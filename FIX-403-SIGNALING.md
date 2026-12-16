# Fix 403 Forbidden Error on Signaling INSERT

## Error Confirmed

```
POST /rest/v1/signaling returns 403 Forbidden
Error code: 42501
Message: new row violates row-level security policy for table "signaling"
```

## Root Cause

The RLS INSERT policy on the `signaling` table checks:
```sql
WITH CHECK (auth.uid() = sender_id)
```

The 403 error means **this condition is false**. Possible reasons:

1. **`auth.uid()` returns NULL** - User is not authenticated
2. **`sender_id` ≠ `auth.uid()`** - Wrong user ID is being passed
3. **Policy doesn't exist** - Policy was never created or dropped

---

## The Fix

### Step 1: Recreate RLS Policies with Better SELECT Policy

Run in Supabase SQL Editor:
```sql
-- File: supabase/fix-signaling-rls.sql
```

**Key changes**:
- INSERT policy explicitly checks `auth.uid() IS NOT NULL`
- **SELECT policy now allows users to read their own sent signals** (not just received)
  - This fixes: Realtime delivery AND `.select()` after insert
  - Old: `USING (auth.uid() = receiver_id)`
  - New: `USING (auth.uid() = sender_id OR auth.uid() = receiver_id)`

### Step 2: Verify Auth Before Sending (Already Fixed in webrtc.js)

The updated `sendSignal()` function now:
1. Calls `auth.getUser()` to verify authentication
2. Compares `user.id` with `this.userId`
3. Shows detailed diagnostic logs if they don't match
4. Refuses to send signal if auth check fails

### Step 3: Enable Realtime for signaling (If Not Already Done)

Run in Supabase SQL Editor:
```sql
-- File: supabase/enable-signaling-realtime.sql
ALTER PUBLICATION supabase_realtime ADD TABLE signaling;
```

### Step 4: Hard Refresh Both Browsers

After SQL changes: **Cmd+Shift+R** (Mac) or **Ctrl+Shift+F5** (Windows)

---

## Diagnostic Steps

### 1. Check Browser Console Logs

After the fix, `sendSignal()` logs:
```
[WebRTC] 📤 Sending signal: offer
[WebRTC] Auth user ID (auth.uid()): a1b2c3d4-...
[WebRTC] Sender ID (this.userId): a1b2c3d4-...
[WebRTC] Receiver ID (this.remoteUserId): e5f6g7h8-...
[WebRTC] Match: ✓ MATCH
[WebRTC] Payload: { sender_id: "a1b2c3d4-...", receiver_id: "e5f6g7h8-...", ... }
[WebRTC] ✓ Signal sent: offer
[WebRTC] Signal ID: ...
```

**If you see `✗ MISMATCH`**:
- The problem is in how `currentUser.id` is obtained
- Check `SupabaseHelper.checkAuth()` returns `auth.getUser()` result

**If you still see 403 error after `✓ MATCH`**:
- The RLS policy isn't correctly created
- Run `fix-signaling-rls.sql` again
- Check policy with `test-signaling-insert.sql`

### 2. Test INSERT Manually in Supabase

Run in Supabase SQL Editor:
```sql
-- File: supabase/test-signaling-insert.sql

-- Check auth context
SELECT 
    auth.uid() AS current_auth_uid,
    CASE 
        WHEN auth.uid() IS NULL THEN '❌ NOT AUTHENTICATED'
        ELSE '✅ AUTHENTICATED'
    END AS auth_status;

-- Check profile exists
SELECT * FROM profiles WHERE id = auth.uid();

-- Check RLS policy
SELECT policyname, with_check 
FROM pg_policies 
WHERE tablename = 'signaling' AND cmd = 'INSERT';
```

**Expected**:
- `auth.uid()`: Returns your user UUID (not NULL)
- Profile exists for that UUID
- Policy exists with `auth.uid() = sender_id` check

### 3. Check Supabase Dashboard Logs

Go to: **Supabase Dashboard → Logs → Database**

Filter for: `42501` or `policy`

Look for lines like:
```
permission denied for table signaling
new row violates row-level security policy for table "signaling"
```

These logs show which policy failed and why.

---

## Common Issues

### Issue 1: `auth.uid()` returns NULL

**Symptom**: Console shows `Auth user ID (auth.uid()): undefined`

**Cause**: User is not authenticated or session expired

**Solution**:
1. Check user is signed in: Open console and run:
   ```javascript
   const { data } = await window.supabaseClient.auth.getUser();
   console.log('User:', data.user);
   ```
2. If `null`, sign in again
3. Check Supabase client initialization in `supabase.js`

### Issue 2: `sender_id` doesn't match `auth.uid()`

**Symptom**: Console shows `✗ MISMATCH`

**Cause**: `currentUser.id` doesn't come from `auth.getUser()`

**Solution**:
1. Check `video-chat.html` line ~130:
   ```javascript
   currentUser = await SupabaseHelper.checkAuth(true);
   ```
2. Check `supabase.js` `checkAuth()` returns `getCurrentUser()` result
3. Check `getCurrentUser()` returns `auth.getUser().user`

### Issue 3: Policy doesn't exist

**Symptom**: Query in `test-signaling-insert.sql` returns 0 rows for policy

**Solution**: Run `fix-signaling-rls.sql`

### Issue 4: SELECT policy blocks `.select()` after insert

**Symptom**: INSERT succeeds but `.select().single()` returns no rows

**Cause**: Old SELECT policy only allowed `receiver_id = auth.uid()`

**Solution**: The new policy allows `sender_id = auth.uid() OR receiver_id = auth.uid()`

---

## Expected Flow After Fix

### Browser A (Initiator)

```
[WebRTC] Subscribing to signaling channel
[WebRTC] Signaling subscription status: SUBSCRIBED
[WebRTC] ⏰ Creating offer in 1 second...
[WebRTC] ⏰ Delay complete, creating offer now...
[WebRTC] INITIATOR: Creating offer...
[WebRTC] ✓ Local description (offer) set

[WebRTC] 📤 Sending signal: offer
[WebRTC] Auth user ID (auth.uid()): a1b2c3d4-...
[WebRTC] Sender ID (this.userId): a1b2c3d4-...
[WebRTC] Match: ✓ MATCH
[WebRTC] ✓ Signal sent: offer
[WebRTC] Signal ID: s1g2n3a4-...

[WebRTC] ━━━ Local ICE candidate generated
[WebRTC] 📤 Sending signal: ice_candidate
[WebRTC] ✓ Signal sent: ice_candidate

[WebRTC] 📥 Signal received: answer
[WebRTC] ✓ Signal is from correct peer, processing...
[WebRTC] ✓ Remote description (answer) set

[WebRTC] ━━━ ICE state: connected
[WebRTC] ✅ ICE CONNECTION READY
[WebRTC] ━━━ Connection state: connected
[WebRTC] ✅ PEER CONNECTION ESTABLISHED
```

### Browser B (Responder)

```
[WebRTC] Subscribing to signaling channel
[WebRTC] ✓ Responder subscription ready, waiting for offer...

[WebRTC] 📥 Signal received: offer
[WebRTC] ✓ Signal is from correct peer, processing...
[WebRTC] RESPONDER: Received offer
[WebRTC] ✓ Remote description (offer) set
[WebRTC] ✓ Local description (answer) set

[WebRTC] 📤 Sending signal: answer
[WebRTC] Auth user ID (auth.uid()): e5f6g7h8-...
[WebRTC] Sender ID (this.userId): e5f6g7h8-...
[WebRTC] Match: ✓ MATCH
[WebRTC] ✓ Signal sent: answer

[WebRTC] 📥 Signal received: ice_candidate
[WebRTC] ✓ ICE candidate added

[WebRTC] ━━━ ICE state: connected
[WebRTC] ✅ ICE CONNECTION READY
[WebRTC] ━━━ Connection state: connected
[WebRTC] ✅ PEER CONNECTION ESTABLISHED
```

---

## Verification Checklist

After applying the fix:

✅ Run `fix-signaling-rls.sql` in Supabase SQL Editor  
✅ Verify 4 policies exist (INSERT, SELECT, UPDATE, DELETE)  
✅ Run `enable-signaling-realtime.sql` (if not done already)  
✅ Verify signaling is in `supabase_realtime` publication  
✅ Hard refresh both browsers  
✅ Open console in both browsers  
✅ Start matching  
✅ Check for `✓ MATCH` in signal sending logs  
✅ Check for `✓ Signal sent: offer`  
✅ Check for `📥 Signal received: offer` in responder  
✅ Check for `✅ PEER CONNECTION ESTABLISHED` in both  
✅ Both users see/hear each other  

---

## Files Changed

### 1. `supabase/fix-signaling-rls.sql` (NEW)
- Drops and recreates all signaling RLS policies
- **Key fix**: SELECT policy allows reading own sent signals
- Adds `auth.uid() IS NOT NULL` checks

### 2. `supabase/test-signaling-insert.sql` (NEW)
- Diagnostic queries to test INSERT operation
- Checks auth context, profile existence, policies
- Step-by-step debugging guide

### 3. `js/webrtc.js`
- `sendSignal()`: 
  - Calls `auth.getUser()` before sending
  - Compares `user.id` with `this.userId`
  - Shows detailed mismatch diagnostics
  - Shows RLS error explanation if 42501

### 4. `FIX-403-SIGNALING.md` (NEW)
- This document

---

## Rollback

If the fix causes issues:

```sql
-- Restore old SELECT policy
DROP POLICY IF EXISTS "Users can read own signals" ON signaling;

CREATE POLICY "Users can read received signals"
    ON signaling FOR SELECT
    USING (auth.uid() = receiver_id);
```

---

## Why This Fix Works

**Before**:
- INSERT policy: ✓ Correct (`auth.uid() = sender_id`)
- SELECT policy: ✗ Only allowed receiver to read (`auth.uid() = receiver_id`)
- Result: 
  - `.select()` after insert failed (sender can't read their own signal)
  - Realtime might not deliver (depends on how Supabase evaluates the subscription filter)

**After**:
- INSERT policy: ✓ Still correct, now explicit about NOT NULL
- SELECT policy: ✓ Allows sender OR receiver (`auth.uid() = sender_id OR auth.uid() = receiver_id`)
- Result:
  - `.select()` after insert succeeds ✓
  - Realtime delivers to receiver ✓
  - Both can read the signal for debugging ✓

**The enhanced logging in `sendSignal()` will immediately show if the problem is auth mismatch (before INSERT is even attempted).**

---

## Still Not Working?

1. **Share the console logs** from both browsers (especially the signal sending section)
2. **Run** `test-signaling-insert.sql` and share results
3. **Check** Supabase Dashboard → Database → Logs for 42501 errors
4. **Verify** profile exists:
   ```sql
   SELECT * FROM profiles WHERE id = auth.uid();
   ```
5. **Test** auth independently:
   ```javascript
   const { data } = await window.supabaseClient.auth.getUser();
   console.log('Auth user:', data.user?.id);
   
   const { data: profile } = await window.supabaseClient
     .from('profiles')
     .select('*')
     .eq('id', data.user?.id)
     .single();
   console.log('Profile:', profile);
   ```
