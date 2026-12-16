# Two-Browser Test Checklist

## Pre-Test Setup
- [ ] Server running on http://localhost:8000
- [ ] Two authenticated Supabase accounts ready
- [ ] Browser A: Chrome regular window
- [ ] Browser B: Chrome incognito window
- [ ] DevTools open in both browsers (F12)

## Test 1: Basic Matching

### Browser A
- [ ] Sign in with Account 1
- [ ] Dashboard displays user name
- [ ] Online users shows a number (should be 1)
- [ ] Click "Start Matching"
- [ ] See "Searching for someone..." overlay
- [ ] Console shows: `[Matching] ✓ User is now searching`

### Browser B
- [ ] Sign in with Account 2 (different account)
- [ ] Dashboard displays user name
- [ ] Online users shows 2
- [ ] Click "Start Matching"
- [ ] Should match immediately with Browser A

### Expected Console Logs (Browser B - Initiator)
```
[Matching] ✓ Match created with: <uuid-A>
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] INITIATOR: Creating offer...
[WebRTC] My ID: <uuid-B>
[WebRTC] Remote ID: <uuid-A>
[WebRTC] ✓ Offer sent
```

### Expected Console Logs (Browser A - Responder)
```
[Matching] ✓ Match found with: <uuid-B>
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] RESPONDER: Received offer
[WebRTC] ✓ Answer sent
```

### Both Browsers
- [ ] Console shows: `[WebRTC] ━━━ Connection state: connected`
- [ ] Console shows: `[WebRTC] ✅ PEER CONNECTION ESTABLISHED`
- [ ] Console shows: `[UI] ✅ Showing connected UI`
- [ ] Overlay disappears
- [ ] Remote video appears
- [ ] Local video visible (picture-in-picture)
- [ ] Controls visible at bottom
- [ ] Shows "Connected" text

---

## Test 2: Error Verification

### Check Console (Both Browsers)
- [ ] NO `409 Conflict` errors
- [ ] NO `406 Not Acceptable` errors
- [ ] NO `supabase.from is not a function` errors
- [ ] NO `supabase.channel is not a function` errors

---

## Test 3: Controls

### In Either Browser
- [ ] Click microphone toggle - audio mutes/unmutes
- [ ] Click camera toggle - video stops/starts
- [ ] Video element shows black when camera off
- [ ] Other user sees changes

---

## Test 4: Next Button

### Browser A
- [ ] Click "Next" button
- [ ] Console shows: `[Matching] Ending match`
- [ ] Console shows: `[Matching] ✓ Match ended`
- [ ] Console shows: `[Matching] Starting search...`
- [ ] Returns to searching state

### Browser B
- [ ] Should see disconnect message
- [ ] Returns to dashboard OR continues searching (depending on implementation)

---

## Test 5: Cancel Search

### Browser A
- [ ] Click "Start Matching"
- [ ] While searching, click "Cancel"
- [ ] Returns to dashboard
- [ ] Console shows: `[Matching] ✓ Stopped searching`

---

## Test 6: End Call

### Complete a match first, then:
- [ ] Click "End Call" button
- [ ] Returns to dashboard
- [ ] Other user sees disconnect
- [ ] Console shows cleanup logs

---

## Test 7: Session Management

### Check Database (via Supabase dashboard or SQL)
```sql
SELECT user_id, is_searching, matched_with, session_state 
FROM active_sessions;
```

- [ ] Only ONE row per user (no duplicates)
- [ ] When searching: `is_searching = true`, `session_state = 'searching'`
- [ ] When matched: `matched_with` has partner ID, `session_state = 'matched'`
- [ ] When idle: `is_searching = false`, `session_state = 'idle'`

---

## Test 8: Signaling Messages

### During Active Call
Check signaling table:
```sql
SELECT sender_id, receiver_id, signal_type, created_at 
FROM signaling 
ORDER BY created_at DESC 
LIMIT 20;
```

- [ ] Should see `offer` message
- [ ] Should see `answer` message
- [ ] Should see multiple `ice_candidate` messages
- [ ] All messages between correct user IDs

### After Call Ends
- [ ] Signaling messages should be cleaned up
- [ ] No stale messages left for ended calls

---

## Test 9: Page Refresh During Call

### Browser A in a call
- [ ] Hard refresh (Cmd+Shift+R / Ctrl+F5)
- [ ] Session should clean up
- [ ] Browser B should detect disconnect

---

## Test 10: Concurrent Matching

### Setup
- [ ] Browser A: Start matching
- [ ] Browser C (3rd browser): Start matching with different account
- [ ] Browser B: Start matching

### Expected
- [ ] Browser B matches with either A or C (not both)
- [ ] Only ONE match room created
- [ ] No duplicate matches
- [ ] Third user continues searching

---

## Success Criteria Summary

### ✅ Must Pass
- [ ] No 409 or 406 errors
- [ ] Both users match successfully
- [ ] Offer/answer/ICE exchange visible in logs
- [ ] Connection state reaches 'connected'
- [ ] Remote video visible on both sides
- [ ] "Connected" only shows when actually connected
- [ ] One session per user in database
- [ ] Online count shows numbers (not `--`)

### ⚠️ May Fail (Known Limitation)
- [ ] WebRTC connection in restrictive networks (needs TURN servers)

---

## If WebRTC Connection Fails

### Check Console for:
```
[WebRTC] ❌ ICE connection failed - may need TURN servers
```

This means:
- Offer/answer exchange worked ✅
- Matching worked ✅
- But network doesn't allow direct peer connection ❌
- Solution: Configure TURN servers (see FIXES-COMPLETE.md)

### Verify on Same Network First
For initial testing, ensure both browsers are on the same local network to rule out network issues.

---

## Debugging Tips

### View Your Session
```javascript
// In browser console
await MatchingHelper.getCurrentSession(currentUser.id)
```

### View All Online Users
```javascript
// In browser console
const { data } = await window.supabaseClient
    .from('active_sessions')
    .select('*, user:profiles!active_sessions_user_id_fkey(name)')
    .gte('last_heartbeat', new Date(Date.now() - 120000).toISOString());
console.table(data);
```

### View Signaling Messages
```javascript
const { data } = await window.supabaseClient
    .from('signaling')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);
console.table(data);
```

### Reset Everything (if needed)
```javascript
// Paste debug-console-commands.js, then:
await fullCleanup()
// Refresh both browsers
```

---

## Report Results

After testing, note:

**What Worked:**
- 

**What Failed:**
- 

**Console Errors:**
- 

**Network Environment:**
- Same network? Yes/No
- Behind firewall? Yes/No
- NAT type: (Unknown/Symmetric/Cone/Open)

**Browser/OS:**
- Browser A: (e.g., Chrome 120 on macOS)
- Browser B: (e.g., Chrome 120 Incognito on macOS)
