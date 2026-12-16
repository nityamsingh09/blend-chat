# Quick Fix: WebRTC Connection Timeout

## Problem
Both users match, both see "Match found! Connecting...", but connection times out after 30 seconds.

## Root Cause
**The `signaling` table is not in the Supabase Realtime publication.**

Offers and answers are being inserted into the database, but Realtime is not delivering the INSERT events to subscribers.

---

## Fix (2 Steps, 1 Minute)

### Step 1: Enable Realtime for signaling (30 seconds)

Open **Supabase Dashboard → SQL Editor** and run:

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE signaling;
```

Verify it worked:
```sql
SELECT * FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime' 
  AND tablename = 'signaling';
```

**Expected**: 1 row returned.

### Step 2: Hard Refresh Both Browsers (30 seconds)

Both browsers must reconnect to Realtime:
- **Mac**: `Cmd+Shift+R`
- **Windows/Linux**: `Ctrl+Shift+F5`

---

## Test (1 Minute)

1. **Browser A**: Sign in as User A, go to `/video-chat.html`, click Start
2. **Browser B**: Sign in as User B, go to `/video-chat.html`, click Start

**Expected**: 
- Both users match
- Both see detailed signaling logs in console
- Connection establishes within 10-15 seconds
- Both users see/hear each other

---

## Verify Fix in Console

Open browser console (F12) and check:

### Browser A (Initiator)
```
[WebRTC] 📤 Sending signal: offer
[WebRTC] ✓ Signal sent: offer
[WebRTC] Signal ID: <uuid>

... wait 1-2 seconds ...

[WebRTC] 📥 Signal received: answer
[WebRTC] ✓ Signal is from correct peer, processing...
[WebRTC] ✓ Remote description (answer) set
[WebRTC] ✅ ICE CONNECTION READY
[WebRTC] ✅ PEER CONNECTION ESTABLISHED
```

### Browser B (Responder)
```
[WebRTC] ✓ Responder subscription ready, waiting for offer...

... wait 1-2 seconds ...

[WebRTC] 📥 Signal received: offer
[WebRTC] ✓ Signal is from correct peer, processing...
[WebRTC] ✓ Remote description (offer) set
[WebRTC] 📤 Sending signal: answer
[WebRTC] ✓ Signal sent: answer
[WebRTC] ✅ ICE CONNECTION READY
[WebRTC] ✅ PEER CONNECTION ESTABLISHED
```

---

## If Still Not Working

### Check 1: Is Realtime actually enabled?

Run in Supabase SQL Editor:
```sql
-- File: supabase/verify-signaling-setup.sql
SELECT * FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime' 
  AND tablename = 'signaling';
```

**Expected**: 1 row  
**If 0 rows**: Re-run Step 1

### Check 2: Did you hard refresh?

After enabling Realtime, you MUST hard refresh both browsers.

Regular refresh is not enough - the Supabase client needs to reconnect.

### Check 3: Are signals being sent?

Browser A console should show:
```
[WebRTC] ✓ Signal sent: offer
[WebRTC] Signal ID: <uuid>
```

If you see error instead, check RLS policies:
```sql
-- Should exist:
SELECT * FROM pg_policies 
WHERE tablename = 'signaling' 
  AND policyname = 'Users can insert own signals';
```

### Check 4: Are signals being received?

**Before fix**: Browser B console shows NOTHING after Browser A sends offer  
**After fix**: Browser B console shows:
```
[WebRTC] 📥 Signal received: offer
```

If still nothing:
1. Check WebSocket in Network tab (filter: WS)
2. Should see active connection to `realtime-v1.supabase.co`
3. If disconnected, check Supabase project status

---

## What Changed

### Database
- **`supabase/enable-signaling-realtime.sql`** (NEW): Adds signaling to Realtime publication

### Client
- **`js/webrtc.js`**: 
  - Enhanced logging for every signal sent/received
  - Shows signal IDs, sender, receiver, timestamps
  - Better subscription status handling
  
- **`video-chat.html`**:
  - Timeout diagnostics show exact connection states
  - Specific failure reasons instead of generic "timeout"

---

## Why This Happened

Supabase Realtime uses PostgreSQL's logical replication via publications.

For Postgres Changes (`on('postgres_changes', ...)`) to work:
1. Table must exist ✓
2. RLS policies must allow SELECT ✓
3. Client must subscribe ✓
4. **Table must be in `supabase_realtime` publication** ✗ ← **This was missing!**

The subscription showed `SUBSCRIBED` because the client connected to Realtime successfully, but no events were delivered because the table wasn't published.

**After the fix**:
- Signaling table is published ✓
- INSERT events are delivered to subscribers ✓
- Offers reach responders ✓
- Answers reach initiators ✓
- Connection establishes ✓

---

## Success Criteria

✅ Browser A sends offer (see "📤 Sending signal: offer")  
✅ Browser B receives offer within 2 seconds (see "📥 Signal received: offer")  
✅ Browser B sends answer (see "📤 Sending signal: answer")  
✅ Browser A receives answer (see "📥 Signal received: answer")  
✅ ICE candidates exchanged (see multiple "📤 Sending signal: ice_candidate")  
✅ Connection established (see "✅ PEER CONNECTION ESTABLISHED")  
✅ Both users see remote video  
✅ Both users hear remote audio  
✅ No timeout after 30 seconds  

---

## Documentation

For complete details, see:
- **`WEBRTC-SIGNALING-FIX.md`**: Complete diagnostic guide with all console logs
- **`supabase/verify-signaling-setup.sql`**: Comprehensive verification script

---

## The One-Line Fix

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE signaling;
```

Then hard refresh both browsers. That's it.
