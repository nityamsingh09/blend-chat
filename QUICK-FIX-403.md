# Quick Fix: 403 Forbidden on Signaling INSERT

## Problem
```
POST /rest/v1/signaling → 403 Forbidden
Error: 42501 - new row violates row-level security policy
```

## Root Cause
The SELECT policy on `signaling` table only allowed receivers to read signals:
```sql
USING (auth.uid() = receiver_id)  -- ❌ Wrong
```

This caused:
- `.select()` after insert to fail (sender can't read their own signal)
- Possible Realtime delivery issues

---

## Fix (3 Steps, 2 Minutes)

### Step 1: Fix RLS Policies (1 minute)

Open **Supabase Dashboard → SQL Editor** and run:

```sql
-- File: supabase/fix-signaling-rls.sql

-- Drop old policies
DROP POLICY IF EXISTS "Users can insert own signals" ON signaling;
DROP POLICY IF EXISTS "Users can read received signals" ON signaling;
DROP POLICY IF EXISTS "Users can update received signals" ON signaling;
DROP POLICY IF EXISTS "Users can delete own signals" ON signaling;

-- Create correct INSERT policy
CREATE POLICY "Users can insert own signals"
    ON signaling FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = sender_id);

-- Create correct SELECT policy (KEY FIX)
CREATE POLICY "Users can read own signals"
    ON signaling FOR SELECT
    USING (auth.uid() IS NOT NULL AND (auth.uid() = sender_id OR auth.uid() = receiver_id));

-- Create UPDATE policy
CREATE POLICY "Users can update received signals"
    ON signaling FOR UPDATE
    USING (auth.uid() IS NOT NULL AND auth.uid() = receiver_id)
    WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = receiver_id);

-- Create DELETE policy
CREATE POLICY "Users can delete own signals"
    ON signaling FOR DELETE
    USING (auth.uid() IS NOT NULL AND (auth.uid() = sender_id OR auth.uid() = receiver_id));
```

### Step 2: Enable Realtime (30 seconds)

```sql
-- File: supabase/enable-signaling-realtime.sql
ALTER PUBLICATION supabase_realtime ADD TABLE signaling;
```

### Step 3: Hard Refresh (30 seconds)

Both browsers: **Cmd+Shift+R** (Mac) or **Ctrl+Shift+F5** (Windows)

---

## Test

1. Browser A: Sign in as User A, go to video-chat, click Start
2. Browser B: Sign in as User B, go to video-chat, click Start
3. Check console for:
   ```
   [WebRTC] ✓ Signal sent: offer
   [WebRTC] 📥 Signal received: offer
   [WebRTC] ✓ Signal sent: answer
   [WebRTC] ✅ PEER CONNECTION ESTABLISHED
   ```

**Expected**: Both users connect within 10-15 seconds

---

## Verify Fix

### In Browser Console

Look for this in Browser A:
```
[WebRTC] 📤 Sending signal: offer
[WebRTC] Auth user ID (auth.uid()): a1b2c3d4-...
[WebRTC] Sender ID (this.userId): a1b2c3d4-...
[WebRTC] Match: ✓ MATCH
[WebRTC] ✓ Signal sent: offer
```

**If you see `✗ MISMATCH`**: The user ID doesn't match auth.uid() - this is a different issue

**If you still see 403 after `✓ MATCH`**: Policy wasn't created correctly - re-run Step 1

---

## What Changed

### SELECT Policy (The Key Fix)

**Before**:
```sql
USING (auth.uid() = receiver_id)  -- Only receiver can read
```

**After**:
```sql
USING (auth.uid() = sender_id OR auth.uid() = receiver_id)  -- Sender OR receiver can read
```

**Why this matters**:
- `.select().single()` after INSERT needs sender to read their own signal
- Realtime subscriptions work correctly
- Debugging is easier (sender can verify signal was inserted)

### Enhanced Diagnostics (webrtc.js)

`sendSignal()` now:
1. Checks `auth.getUser()` before sending
2. Compares authenticated user ID with sender ID
3. Shows detailed logs including match status
4. Explains RLS errors if they occur

---

## Still Getting 403?

### Check 1: Is user authenticated?

Browser console:
```javascript
const { data } = await window.supabaseClient.auth.getUser();
console.log('User:', data.user?.id);
```

Expected: User object with valid UUID  
If `null`: Sign in again

### Check 2: Do IDs match?

Look for this in console:
```
[WebRTC] Auth user ID (auth.uid()): <uuid1>
[WebRTC] Sender ID (this.userId): <uuid2>
[WebRTC] Match: ✓ MATCH  <-- Should be ✓ MATCH
```

If `✗ MISMATCH`: The problem is `currentUser.id` is wrong - check `SupabaseHelper.checkAuth()`

### Check 3: Does policy exist?

Supabase SQL Editor:
```sql
SELECT policyname, cmd, with_check, qual
FROM pg_policies
WHERE tablename = 'signaling';
```

Expected: 4 rows (INSERT, SELECT, UPDATE, DELETE)  
If not: Re-run Step 1

---

## Success Criteria

✅ No 403 errors in console  
✅ See `✓ Signal sent: offer` in Browser A  
✅ See `📥 Signal received: offer` in Browser B within 2 seconds  
✅ See `✓ Signal sent: answer` in Browser B  
✅ See `📥 Signal received: answer` in Browser A  
✅ See `✅ PEER CONNECTION ESTABLISHED` in both  
✅ Both users see/hear each other  

---

## Documentation

For complete details, see:
- **`FIX-403-SIGNALING.md`**: Complete diagnostic guide
- **`supabase/test-signaling-insert.sql`**: Manual testing queries

---

## The One-Line Root Cause

**The SELECT policy prevented senders from reading their own signals, breaking `.select()` after INSERT.**

The fix: Allow both sender and receiver to read signals.
