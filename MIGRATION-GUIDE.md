# Bliend Chat - RLS Migration Guide

## Overview

This migration fixes the RLS (Row Level Security) errors by implementing:
1. Proper RLS policies for all tables
2. Secure server-side RPC for match creation
3. Secure RPC for online users count
4. Client-side code that respects RLS boundaries

## Critical Issue Fixed

**Root Cause:** Client JavaScript was trying to update BOTH users' `active_sessions` rows from one browser session. This violates RLS because:
- User A's browser can only update User A's session (via `auth.uid()`)
- User A's browser CANNOT update User B's session
- This caused `42501: new row violates row-level security policy` errors

**Solution:** Server-side RPC function that:
- Runs with `SECURITY DEFINER` (elevated privileges)
- Validates both users are eligible
- Atomically updates both sessions
- Uses row-level locks to prevent race conditions

---

## Step 1: Run SQL Migration

### In Supabase SQL Editor

1. Navigate to your Supabase project
2. Go to SQL Editor
3. Run the **entire** `supabase/rls-and-matching-rpc.sql` file

This will:
- ✅ Enable RLS on all tables
- ✅ Create policies for profiles, sessions, signaling, reports, blocks, bans
- ✅ Create `create_match(candidate_user_id UUID)` RPC function
- ✅ Create `get_online_users_count()` RPC function
- ✅ Create `cleanup_stale_sessions()` helper function
- ✅ Grant appropriate permissions

### Verification

After running the migration, verify:

```sql
-- Check RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';
-- All should show 't' (true)

-- Check policies exist
SELECT schemaname, tablename, policyname 
FROM pg_policies 
WHERE schemaname = 'public';
-- Should show multiple policies per table

-- Check functions exist
SELECT proname, proargnames 
FROM pg_proc 
WHERE proname IN ('create_match', 'get_online_users_count', 'cleanup_stale_sessions');
-- Should show all 3 functions
```

---

## Step 2: Code Changes Already Applied

The following files have been updated to use the secure RPCs:

### 1. `js/matching-fixed.js`

#### `createMatch()` - Now uses RPC
**Before:**
```javascript
// ❌ Tried to update both users' sessions from client
await client.from('active_sessions').upsert({ user_id: user1Id, matched_with: user2Id })
await client.from('active_sessions').upsert({ user_id: user2Id, matched_with: user1Id })
```

**After:**
```javascript
// ✅ Calls secure RPC that handles both updates
const { data, error } = await client.rpc('create_match', {
    candidate_user_id: user2Id
}).single();
```

#### `endMatch()` - Only updates own session
**Before:**
```javascript
// ❌ Tried to update both users' sessions
await client.from('active_sessions').update(...).eq('user_id', userId);
if (matchedUserId) {
    await client.from('active_sessions').update(...).eq('user_id', matchedUserId); // ❌ RLS violation
}
```

**After:**
```javascript
// ✅ Only updates own session (RLS allows this)
await client.from('active_sessions').upsert({
    user_id: userId,
    matched_with: null,
    session_state: 'idle'
}, { onConflict: 'user_id' });
// Partner's session updated by their own client or cleanup function
```

#### `getOnlineUsersCount()` - Now uses RPC
**Before:**
```javascript
// ❌ Direct database query - might fail with RLS
const { count } = await client.from('active_sessions').select('*', { count: 'exact' })
```

**After:**
```javascript
// ✅ Uses secure RPC
const { data } = await client.rpc('get_online_users_count');
```

---

## Step 3: Testing Protocol

### Prerequisites
- SQL migration completed and verified
- Two different authenticated Supabase accounts
- Two separate browser sessions (regular + incognito)
- Server running on http://localhost:8000

### Test Sequence

#### Browser A (User 1)
1. Sign in
2. Open DevTools console
3. Click "Start Matching"

**Expected Console:**
```
[Matching] Starting search for user: <uuid-A>
[Matching] ✓ User is now searching
```

#### Browser B (User 2)
1. Sign in with different account
2. Open DevTools console
3. Click "Start Matching"

**Expected Console (Browser B):**
```
[Matching] ✓ Match created via RPC
[Matching] Room ID: room-<uuid-1>-<uuid-2>-<timestamp>
[Matching] Partner ID: <uuid-A>
[WebRTC] INITIATOR: Creating offer...
```

**Expected Console (Browser A):**
```
[Matching] ✓ Match found with: <uuid-B>
[WebRTC] RESPONDER: Received offer
[WebRTC] ✓ Answer sent
```

### Success Criteria

- [ ] NO `42501` errors (RLS policy violation)
- [ ] NO `403 Forbidden` errors
- [ ] NO `409 Conflict` on active_sessions
- [ ] Both users match successfully
- [ ] Both receive same room ID
- [ ] Offer/answer/ICE exchange completes
- [ ] Connection state reaches 'connected'
- [ ] Remote video visible on both sides
- [ ] Online count shows actual number (not `--`)

### Failure Scenarios to Test

#### Race Condition Test
1. Browser A: Click "Start Matching"
2. Browser B: Click "Start Matching"  
3. Browser C (3rd account): Click "Start Matching" at same time as B

**Expected:**
- Only ONE match created between A and B OR A and C
- No duplicate matches
- No RLS errors
- Third user continues searching

#### Cancel During Match
1. Complete a match between two users
2. Browser A: Click "End Call"
3. Check Browser B sees disconnect
4. Check both sessions clean up correctly

#### Database Verification

After successful match:
```sql
-- Check both users matched
SELECT user_id, matched_with, session_state 
FROM active_sessions 
WHERE user_id IN ('<uuid-A>', '<uuid-B>');
-- Both should show matched_with = other user's ID
```

After cleanup:
```sql
-- Check sessions reset
SELECT user_id, matched_with, session_state 
FROM active_sessions 
WHERE user_id IN ('<uuid-A>', '<uuid-B>');
-- Both should show matched_with = NULL, session_state = 'idle'
```

---

## Step 4: Common Issues and Solutions

### Issue: "function create_match does not exist"
**Cause:** SQL migration not run or failed partway
**Solution:** 
```sql
-- Check if function exists
SELECT proname FROM pg_proc WHERE proname = 'create_match';
-- If empty, re-run the entire rls-and-matching-rpc.sql
```

### Issue: "permission denied for function create_match"
**Cause:** User role not granted execution
**Solution:**
```sql
-- Grant to authenticated users
GRANT EXECUTE ON FUNCTION create_match(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_online_users_count() TO authenticated;
```

### Issue: Still getting 42501 errors
**Cause:** Client code still trying to update other users' rows
**Solution:**
- Check you're using the LATEST `matching-fixed.js`
- Hard refresh browser (Cmd+Shift+R / Ctrl+Shift+F5)
- Verify createMatch() uses `client.rpc('create_match', ...)`

### Issue: Online count shows 0 when users are online
**Cause:** Heartbeat not updating or RPC not working
**Solution:**
```sql
-- Check active sessions
SELECT user_id, last_heartbeat, 
       NOW() - last_heartbeat AS age 
FROM active_sessions;

-- Manually test RPC
SELECT get_online_users_count();
```

### Issue: Match succeeds but partner doesn't get notified
**Cause:** Realtime subscription not working or matching subscription timing
**Solution:**
- Check Supabase Realtime is enabled for `active_sessions` table
- Verify `subscribeToMatching()` is called after `startSearching()`
- Check console for realtime connection status

---

## Step 5: Architecture Summary

### Before (Broken)
```
Browser A                     Supabase                    Browser B
    |                             |                           |
    |-- update user_a session --> |                           |
    |-- update user_b session --> |  ❌ RLS VIOLATION         |
    |                             |                           |
```

### After (Fixed)
```
Browser A                     Supabase RPC                Browser B
    |                             |                           |
    |-- call create_match(B) --> [RPC validates]              |
    |                            [updates A's session]         |
    |                            [updates B's session] ✅     |
    |<-- returns room_id ----    [commits transaction]        |
    |                             |                           |
    |                             |-- realtime notify ------->|
    |                             |                           |
```

### Key Principles

1. **Each client only updates their own session**
   - Insert/update own row: ✅ Allowed by RLS
   - Update other user's row: ❌ Blocked by RLS

2. **Cross-user operations via RPC**
   - Match creation: RPC with SECURITY DEFINER
   - Validation: RPC checks eligibility
   - Atomicity: RPC uses row locks

3. **Cleanup is cooperative**
   - Each client cleans up their own session
   - Stale sessions handled by scheduled cleanup function

---

## Step 6: Security Considerations

### What's Secure ✅

- **RLS enforced on all tables**
- **Users can only modify their own records**
- **Match creation requires validation**
- **Service role key never exposed to frontend**
- **RPC uses `auth.uid()` to verify caller**
- **Row locks prevent race conditions**
- **No arbitrary user matching**

### What Still Needs Production Hardening 🔧

1. **Rate limiting on RPC calls**
   - Add Supabase Edge Functions rate limiting
   - Or implement token bucket in RPC

2. **TURN servers for WebRTC**
   - Current config only uses STUN
   - Production needs TURN for restrictive networks

3. **Scheduled cleanup**
   - Run `cleanup_stale_sessions()` every 5 minutes via pg_cron
   - Or Supabase Edge Function on schedule

4. **Monitoring**
   - Log RPC failures
   - Alert on abnormal match creation rates
   - Track abandoned sessions

---

## Rollback Plan

If issues occur:

### 1. Disable RLS (temporary, emergency only)
```sql
ALTER TABLE active_sessions DISABLE ROW LEVEL SECURITY;
ALTER TABLE signaling DISABLE ROW LEVEL SECURITY;
-- ⚠️ This is insecure - for debugging only
```

### 2. Drop RPC functions
```sql
DROP FUNCTION IF EXISTS create_match(UUID);
DROP FUNCTION IF EXISTS get_online_users_count();
```

### 3. Restore previous code
```bash
git checkout HEAD~1 js/matching-fixed.js
# Then hard refresh browsers
```

---

## Success Checklist

- [ ] SQL migration run successfully
- [ ] RLS enabled on all tables (verified)
- [ ] RPC functions created (verified)
- [ ] Code changes applied to matching-fixed.js
- [ ] Two-browser test passed
- [ ] No 42501, 403, or 409 errors
- [ ] Online count displays correctly
- [ ] Match creation works atomically
- [ ] WebRTC connection establishes
- [ ] Video streams connect
- [ ] Cancel/Next work correctly

---

## Support

If testing reveals issues:

1. Check console for exact error messages
2. Run SQL verification queries
3. Check Supabase logs (Dashboard → Logs → Database)
4. Verify user authentication (auth.uid() returns valid UUID)
5. Test RPC functions directly in SQL Editor:
   ```sql
   -- Test as authenticated user
   SELECT * FROM create_match('<other-user-uuid>'::UUID);
   SELECT get_online_users_count();
   ```

---

**Migration Status:** Ready for testing
**Files Changed:** 2 (matching-fixed.js + new rls-and-matching-rpc.sql)
**SQL to Run:** 1 file (rls-and-matching-rpc.sql)
**Breaking Changes:** None (graceful upgrade)
