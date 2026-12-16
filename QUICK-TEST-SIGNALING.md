# Quick Test: WebRTC Signaling ID Fix

## What Was Fixed

**Problem**: sender_id was using constructor parameter instead of authenticated user ID  
**Solution**: Always get authenticated ID from `auth.getUser()` when sending signals

---

## Quick Test (5 Minutes)

### 1. Open Two Browsers
- Browser A: Regular window, sign in as User A
- Browser B: Incognito window, sign in as User B

### 2. Start Matching
Both browsers: Go to `/video-chat.html` → Click "Start"

### 3. Check Console Logs

**Browser A** should show:
```
✅ Signal sent successfully: offer
  sender_id: <userA-id>
  receiver_id: <userB-id>
```

**Browser B** should show:
```
📥 Signal received: offer
  From (sender_id): <userA-id>
  To (receiver_id): <userB-id>
✓ Signal is for me and from correct peer
✅ Signal sent successfully: answer
```

**Both browsers** should show:
```
✅ ICE CONNECTION READY
✅ PEER CONNECTION ESTABLISHED
```

### 4. Verify Connection
- Overlay disappears
- Video controls appear
- Both users see each other's video
- Audio works both ways

---

## Success Criteria

✅ No 403 Forbidden errors  
✅ No 42501 RLS policy violation errors  
✅ Every signal shows correct sender_id = authenticated user  
✅ Every signal shows correct receiver_id = partner  
✅ Offer sent and received  
✅ Answer sent and received  
✅ Connection established within 15 seconds  
✅ Both videos appear  

---

## If It Fails

### Check 1: Console Errors
Look for:
- ❌ "RLS POLICY VIOLATION" → sender_id doesn't match auth.uid()
- ❌ "Failed to send signal" → Network or auth issue
- ❌ "Signal not for me" → Wrong receiver_id

### Check 2: Verify Logs Show Correct IDs

For **every signal sent**, verify:
```
Authenticated user ID: <user-id>
Using as sender_id: <same-user-id>  ← Must match!
Using as receiver_id: <partner-id>
```

If sender_id ≠ authenticated ID, the fix didn't apply.

### Check 3: Hard Refresh
Both browsers: **Cmd+Shift+R** (Mac) or **Ctrl+Shift+F5** (Windows)

---

## Diagnostic Commands

### In Browser Console

```javascript
// Check authenticated user
const { data } = await window.supabaseClient.auth.getUser();
console.log('My ID:', data.user?.id);

// Check partner ID
console.log('Partner:', matchedUser?.user_id);

// Check if signaling is in Realtime
// (Should see signaling in the list)
const { data: tables } = await window.supabaseClient
  .from('pg_publication_tables')
  .select('*')
  .eq('pubname', 'supabase_realtime');
console.log('Realtime tables:', tables);
```

### In Supabase SQL Editor

```sql
-- Check recent signals
SELECT 
    sender_id,
    receiver_id,
    signal_type,
    created_at
FROM signaling
ORDER BY created_at DESC
LIMIT 10;

-- Verify auth matches profile
SELECT auth.uid() = id as ids_match
FROM profiles
WHERE id = auth.uid();
```

---

## Expected Timeline

- **0s**: Both click Start
- **1-2s**: Match found, both see "Match found! Connecting..."
- **2-3s**: Initiator sends offer
- **3-4s**: Responder receives offer, sends answer
- **4-5s**: Initiator receives answer
- **5-10s**: ICE candidates exchanged
- **10-15s**: Connection established, videos appear

If timeout after 30s, check which stage failed in console logs.

---

## Documentation

Full details: `SIGNALING-ID-FIX.md`
