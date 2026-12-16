# Bliend Chat - RLS Fix Summary

## Problem Statement

Two authenticated users could discover each other during matching, but the match creation failed with:
- `42501: new row violates row-level security policy for table active_sessions`
- `403 Forbidden` errors when updating active_sessions
- `409 Conflict` on active_sessions upsert

## Root Cause Analysis

### The Core Issue

**Client JavaScript was trying to update BOTH users' session rows from one browser:**

```javascript
// ❌ This violates RLS
await client.from('active_sessions').upsert({ user_id: userA, matched_with: userB })  // ✅ OK
await client.from('active_sessions').upsert({ user_id: userB, matched_with: userA })  // ❌ FORBIDDEN
```

**Why this fails:**
1. Supabase uses `auth.uid()` to identify the authenticated user
2. User A's browser session has `auth.uid() = userA`
3. User A can update rows WHERE `user_id = userA` (via RLS policies)
4. User A CANNOT update rows WHERE `user_id = userB` (RLS blocks this)

### Why RLS Was Missing

The original `schema.sql` had **no RLS policies defined**. Tables had:
- ✅ Proper structure, constraints, indexes
- ✅ Foreign keys, triggers, functions
- ❌ No `ENABLE ROW LEVEL SECURITY`
- ❌ No `CREATE POLICY` statements

This meant:
- In development: Everything worked (RLS not enforced)
- In production: Everything broke (RLS must be explicit)

---

## Solution Architecture

### 1. Enable RLS on All Tables

```sql
ALTER TABLE active_sessions ENABLE ROW LEVEL SECURITY;
-- Repeated for all tables: profiles, reports, blocks, bans, signaling, etc.
```

### 2. Create Granular RLS Policies

**Active Sessions Policies:**
```sql
-- Users can insert/update/delete their OWN session
CREATE POLICY "Users can insert own session" ON active_sessions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own session" ON active_sessions FOR UPDATE
    USING (auth.uid() = user_id);

-- Users can READ searching sessions (for matching queries)
CREATE POLICY "Users can read searching sessions" ON active_sessions FOR SELECT
    USING (is_searching = true);
```

This ensures:
- ✅ Each user controls their own session
- ✅ Users can query searching candidates
- ❌ Users cannot modify other users' sessions

### 3. Secure Server-Side Match Creation RPC

**Function signature:**
```sql
CREATE OR REPLACE FUNCTION create_match(candidate_user_id UUID)
RETURNS TABLE (success BOOLEAN, room_id TEXT, partner_id UUID, error_message TEXT)
SECURITY DEFINER
SET search_path = public
```

**What it does:**
1. Gets `auth.uid()` to identify caller
2. Validates both users are authenticated and eligible
3. Checks neither is already matched
4. Checks for blocks/bans
5. Locks both sessions (prevents race conditions)
6. Atomically updates BOTH sessions (bypasses RLS via SECURITY DEFINER)
7. Returns room_id and partner info

**Security features:**
- ✅ Uses `auth.uid()` - cannot be spoofed
- ✅ Validates all preconditions
- ✅ Row-level locks prevent concurrent matches
- ✅ Fixed `search_path` prevents SQL injection
- ✅ Granted only to `authenticated` role
- ✅ Cannot match arbitrary users (must be searching and eligible)

### 4. Online Users Count RPC

**Why RPC?**
- Complex query joins profiles + active_sessions
- Excludes banned/suspended users
- RLS might limit visibility

**Function:**
```sql
CREATE OR REPLACE FUNCTION get_online_users_count()
RETURNS INTEGER
SECURITY DEFINER
```

Returns count of active, non-banned users with recent heartbeat.

---

## Code Changes

### File 1: `js/matching-fixed.js`

#### Change 1: `createMatch()` - Use RPC

**Before:**
```javascript
const { error: error1 } = await client.from('active_sessions')
    .upsert({ user_id: user1Id, matched_with: user2Id, ... });

const { error: error2 } = await client.from('active_sessions')
    .upsert({ user_id: user2Id, matched_with: user1Id, ... });  // ❌ RLS violation
```

**After:**
```javascript
const { data, error } = await client
    .rpc('create_match', { candidate_user_id: user2Id })
    .single();

if (data.success) {
    return { success: true, roomId: data.room_id, partnerId: data.partner_id };
}
```

#### Change 2: `endMatch()` - Only update own session

**Before:**
```javascript
await client.from('active_sessions').update(...).eq('user_id', userId);
if (matchedUserId) {
    await client.from('active_sessions').update(...).eq('user_id', matchedUserId);  // ❌ RLS violation
}
```

**After:**
```javascript
// Only update own session
await client.from('active_sessions').upsert({
    user_id: userId,
    matched_with: null,
    session_state: 'idle'
}, { onConflict: 'user_id' });

// Partner's session updated by their own client or cleanup function
```

#### Change 3: `getOnlineUsersCount()` - Use RPC

**Before:**
```javascript
const { count } = await client.from('active_sessions')
    .select('*', { count: 'exact', head: true })
    .gte('last_heartbeat', ...);
```

**After:**
```javascript
const { data } = await client.rpc('get_online_users_count');
return data || 0;
```

### File 2: New SQL Files

1. **`supabase/rls-and-matching-rpc.sql`** (NEW)
   - 450+ lines of SQL
   - RLS policies for all tables
   - 3 RPC functions
   - Grants and permissions

2. **`supabase/verify-rls.sql`** (NEW)
   - Verification queries
   - Run after migration to confirm success

### File 3: Documentation

1. **`MIGRATION-GUIDE.md`** (NEW) - Step-by-step migration instructions
2. **`RLS-FIX-SUMMARY.md`** (THIS FILE) - Technical summary

---

## Migration Steps

### Step 1: Run SQL Migration

```bash
# In Supabase SQL Editor, run:
supabase/rls-and-matching-rpc.sql
```

**What it does:**
- Enables RLS on 8 tables
- Creates 20+ RLS policies
- Creates 3 secure RPC functions
- Sets up proper grants

**Verification:**
```bash
# Then run:
supabase/verify-rls.sql
```

Expected output:
```
✅ RLS: 8 of 8 tables have RLS enabled
✅ RPCs: 3 of 3 functions created
🎉 All verification checks passed!
```

### Step 2: Deploy Code Changes

**Files already updated:**
- ✅ `js/matching-fixed.js` - Now uses RPCs

**What to do:**
1. Hard refresh browser (Cmd+Shift+R / Ctrl+Shift+F5)
2. Check console - no JavaScript errors
3. Verify Supabase client initialized

### Step 3: Test Two-Browser Flow

#### Browser A
1. Sign in → Dashboard
2. Click "Start Matching"
3. Console: `[Matching] ✓ User is now searching`

#### Browser B
1. Sign in (different account)
2. Click "Start Matching"
3. Console: `[Matching] ✓ Match created via RPC`
4. Console: `[Matching] Room ID: room-...`

#### Both Browsers
5. Console: `[WebRTC] ✅ PEER CONNECTION ESTABLISHED`
6. See remote video
7. See "Connected" status
8. No 42501, 403, or 409 errors

---

## Expected Behaviors

### ✅ What Should Work

1. **Matching:**
   - User A searches → waits
   - User B searches → immediate match
   - Both get same room ID
   - RPC validates and creates match atomically

2. **Session Management:**
   - Each user updates only their own session
   - upsert with `onConflict: 'user_id'` handles duplicates
   - No 409 conflicts

3. **Online Count:**
   - Dashboard shows actual number (not `--`)
   - Excludes banned users
   - Excludes stale sessions (> 2 min old)

4. **WebRTC:**
   - Offer/answer exchange works
   - ICE candidates flow correctly
   - Video streams connect
   - Controls functional

5. **Cleanup:**
   - Cancel/Next/End cleans up own session
   - Partner's session cleaned by their client
   - Stale sessions handled by cleanup function

### ❌ What Should Be Blocked

1. **Cross-user updates:**
   - User A cannot update User B's session directly
   - Attempting this returns 403 Forbidden

2. **Unauthorized matching:**
   - Cannot call `create_match()` for two other users
   - RPC uses `auth.uid()` to verify caller

3. **Invalid matches:**
   - Cannot match with yourself
   - Cannot match if already matched
   - Cannot match blocked/banned users
   - RPC validates all preconditions

---

## Error Resolution

### Before Fix

**Console errors:**
```
❌ POST /rest/v1/active_sessions 403 (Forbidden)
❌ 42501: new row violates row-level security policy
❌ 409 Conflict on active_sessions?on_conflict=user_id
```

**Database logs:**
```
ERROR: new row violates row-level security policy for table "active_sessions"
DETAIL: Failing row contains (user_id: <other-user-uuid>, ...)
```

### After Fix

**Console logs:**
```
✅ [Matching] ✓ Match created via RPC
✅ [Matching] Room ID: room-abc-def-123456789
✅ [WebRTC] ✅ PEER CONNECTION ESTABLISHED
```

**No errors** in database logs or browser console.

---

## Security Guarantees

### What's Protected

1. **User Sessions:**
   - Each user can only modify their own session
   - Cross-user modifications via validated RPC only

2. **Match Creation:**
   - Requires both users to be searching
   - Validates no blocks/bans
   - Atomic operation (all or nothing)
   - Row locks prevent race conditions

3. **Data Access:**
   - Users can read own profile/session/reports/blocks
   - Users can read public searching sessions (for matching)
   - Users cannot see private data of others

4. **RPC Functions:**
   - Run with elevated privileges (`SECURITY DEFINER`)
   - Fixed `search_path` prevents SQL injection
   - Input validation on all parameters
   - Uses `auth.uid()` for authorization

### What's Still Needed for Production

1. **Rate Limiting:**
   - Limit `create_match()` calls per user
   - Prevent spam/DoS via Edge Functions

2. **Monitoring:**
   - Log failed match attempts
   - Alert on abnormal patterns
   - Track RPC performance

3. **Scheduled Cleanup:**
   - Run `cleanup_stale_sessions()` every 5 minutes
   - Via pg_cron or Edge Functions

4. **TURN Servers:**
   - For WebRTC in restrictive networks
   - See previous documentation

---

## Testing Checklist

### Pre-Test
- [ ] SQL migration run successfully
- [ ] Verification queries passed
- [ ] Code changes deployed (hard refresh browsers)
- [ ] Two authenticated accounts ready
- [ ] Server running on localhost:8000

### Matching Test
- [ ] Browser A: Start Matching
- [ ] Browser B: Start Matching (different account)
- [ ] Both match immediately
- [ ] Console shows RPC success
- [ ] Both receive same room ID
- [ ] No 403, 409, or 42501 errors

### WebRTC Test
- [ ] Offer created (initiator)
- [ ] Answer created (responder)
- [ ] ICE candidates exchanged
- [ ] Connection state: 'connected'
- [ ] Remote video visible (both sides)
- [ ] Audio working (both sides)

### UI Test
- [ ] "Connected" shows only when actually connected
- [ ] Online count shows number (not `--`)
- [ ] Controls functional (Mic, Camera, Next, End)

### Cleanup Test
- [ ] Click "Next" → own session resets
- [ ] Click "End" → returns to dashboard
- [ ] Partner sees disconnect
- [ ] Database: sessions cleaned up

### Database Verification
```sql
-- Check no duplicate sessions
SELECT user_id, COUNT(*) 
FROM active_sessions 
GROUP BY user_id 
HAVING COUNT(*) > 1;
-- Should return 0 rows

-- Check match consistency
SELECT a.user_id, a.matched_with, b.matched_with
FROM active_sessions a
LEFT JOIN active_sessions b ON a.matched_with = b.user_id
WHERE a.matched_with IS NOT NULL;
-- a.matched_with should equal b.user_id
-- b.matched_with should equal a.user_id
```

---

## Files Changed Summary

### New Files (3)
1. `supabase/rls-and-matching-rpc.sql` - RLS policies and RPCs
2. `supabase/verify-rls.sql` - Verification queries
3. `MIGRATION-GUIDE.md` - Detailed migration instructions
4. `RLS-FIX-SUMMARY.md` - This technical summary

### Modified Files (1)
1. `js/matching-fixed.js` - Updated 3 functions to use RPCs

### No Changes Required
- `js/webrtc.js` - Already correct
- `js/supabase.js` - Already correct
- `video-chat.html` - Already correct
- `dashboard.html` - Already correct (online count uses RPC via matching helper)

---

## Rollback Plan

If critical issues occur:

### Emergency Rollback (Temporary)
```sql
-- Disable RLS (INSECURE - for debugging only)
ALTER TABLE active_sessions DISABLE ROW LEVEL SECURITY;
ALTER TABLE signaling DISABLE ROW LEVEL SECURITY;
```

### Code Rollback
```bash
# Revert matching-fixed.js to previous version
git checkout HEAD~1 js/matching-fixed.js
# Hard refresh browsers
```

### Full Rollback
```sql
-- Drop RPC functions
DROP FUNCTION IF EXISTS create_match(UUID);
DROP FUNCTION IF EXISTS get_online_users_count();
DROP FUNCTION IF EXISTS cleanup_stale_sessions();

-- Drop policies
DROP POLICY IF EXISTS "Users can insert own session" ON active_sessions;
-- ... etc for all policies

-- Disable RLS
ALTER TABLE active_sessions DISABLE ROW LEVEL SECURITY;
-- ... etc for all tables
```

---

## Success Metrics

### Before Fix
- ❌ Match success rate: 0%
- ❌ 42501 errors: Constant
- ❌ 403 Forbidden: Constant
- ❌ Online count: Shows `--`

### After Fix (Expected)
- ✅ Match success rate: 100%
- ✅ RLS errors: 0
- ✅ 403 Forbidden: 0
- ✅ Online count: Shows actual number
- ✅ WebRTC connection: Works
- ✅ Two-browser test: Passes

---

## Next Steps

1. **Run SQL migration** in Supabase SQL Editor
2. **Verify** with verify-rls.sql
3. **Test** with two browsers
4. **Monitor** for errors during initial usage
5. **Plan** production hardening (rate limiting, cleanup schedule)

---

## Support

**Issue:** Migration fails
**Check:** Supabase SQL Editor for syntax errors

**Issue:** RPC not found
**Check:** `SELECT proname FROM pg_proc WHERE proname = 'create_match';`

**Issue:** Still getting 403 errors
**Check:** Hard refresh browser, verify correct matching-fixed.js loaded

**Issue:** Online count shows 0
**Check:** `SELECT get_online_users_count();` in SQL Editor

**Issue:** Match succeeds but partner not notified
**Check:** Supabase Realtime enabled for active_sessions table

---

**Status:** ✅ Ready for Testing
**Risk Level:** Low (graceful upgrade, no data loss, rollback available)
**Estimated Testing Time:** 15 minutes
**Breaking Changes:** None (seamless for users)
