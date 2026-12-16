# Test Guide: Auto-Next Matching

## Quick Test (5 Minutes)

### Setup
- **Browser A**: Regular window, User A signed in
- **Browser B**: Incognito window, User B signed in

---

## Test 1: Auto-Next on Remote Disconnect ✅

**What it tests**: Automatic reconnection when partner leaves

**Steps**:
1. Both browsers: Go to `/video-chat.html`, click Start
2. Wait for connection (both see video)
3. **Browser B**: Click "End" button
4. **Browser A**: Watch what happens

**Expected in Browser A**:
1. See: "Partner disconnected. Finding your next stranger..."
2. After ~1.5 seconds, see: "Searching for someone to chat with..."
3. Automatically searches without clicking Next
4. If User C available, connects to User C

**Expected in Browser A Console**:
```
[UI] ⚠️  Connection disconnected
[UI] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[UI] Remote user disconnected - preparing auto-next
[UI] Waiting 1.5 seconds before next match...
[UI] Starting automatic next match...
[UI] Starting search...
```

**Success Criteria**:
- ✅ User A never clicks "Next"
- ✅ Message shows "Partner disconnected"
- ✅ Auto-search starts after 1.5s
- ✅ Local video stays active

**Failure Signs**:
- ❌ Shows "The other person has disconnected" alert
- ❌ User A must click Next manually
- ❌ Camera turns off

---

## Test 2: No Auto-Next When User Clicks End ❌→✅

**What it tests**: Local End button doesn't trigger auto-reconnect

**Steps**:
1. Browser A and B connect
2. **Browser A**: Click "End" button

**Expected**:
1. Browser A redirects to dashboard
2. No auto-search
3. No "Finding your next stranger..." message

**Expected in Browser A Console**:
```
[UI] End call clicked
[UI] User-initiated disconnect
```

**Success Criteria**:
- ✅ Redirects to dashboard immediately
- ✅ No auto-reconnect attempt
- ✅ Camera stops

---

## Test 3: Manual Next Button Still Works ✅

**What it tests**: Next button performs manual search

**Steps**:
1. Browser A and B connect
2. **Browser A**: Click "Next" button

**Expected**:
1. Connection closes
2. Immediately shows: "Searching for someone to chat with..."
3. Manual search (not auto-next)
4. Can match with new user

**Expected in Browser A Console**:
```
[UI] Next button clicked
[UI] Starting search...
```

**Success Criteria**:
- ✅ Immediate search (no 1.5s delay)
- ✅ Message shows standard search text
- ✅ Can connect to new partner

---

## Test 4: Report Button Cancels Auto-Next ✅

**What it tests**: Reporting prevents auto-reconnect

**Steps**:
1. Browser A and B connect
2. **Browser B**: Click "End"
3. **Browser A**: Within 1.5 seconds, click "Report"

**Expected**:
1. Report modal opens
2. No auto-search starts
3. Can submit report

**Expected in Browser A Console**:
```
[UI] Remote user disconnected - preparing auto-next
[UI] Waiting 1.5 seconds before next match...
[UI] Report button clicked
[UI] Cancelled pending auto-next
```

**Success Criteria**:
- ✅ Report modal opens
- ✅ Auto-next cancelled
- ✅ Can submit report

---

## Test 5: Race Condition - End During Delay ✅

**What it tests**: User can cancel auto-next during delay

**Steps**:
1. Browser A and B connect
2. **Browser B**: Click "End"
3. **Browser A**: Within 1.5 seconds, click "End"

**Expected**:
1. Browser A redirects to dashboard
2. Auto-search cancelled
3. No matching attempt

**Expected in Browser A Console**:
```
[UI] Remote user disconnected - preparing auto-next
[UI] Waiting 1.5 seconds before next match...
[UI] End call clicked
[UI] Cancelled pending auto-next
[UI] User ended call during delay - not starting next match
```

**Success Criteria**:
- ✅ Exits to dashboard
- ✅ No search starts
- ✅ Clean exit

---

## Test 6: Multiple Disconnects ✅

**What it tests**: Duplicate disconnect events handled

**Steps**:
1. Browser A and B connect
2. **Browser B**: Close browser tab (hard disconnect)
3. Browser A receives multiple disconnect events

**Expected**:
1. Only one auto-reconnect triggered
2. Single "Partner disconnected" message
3. One search starts

**Expected in Browser A Console**:
```
[UI] Remote user disconnected - preparing auto-next
[UI] Already handling disconnect, skipping...
[UI] Already handling disconnect, skipping...
```

**Success Criteria**:
- ✅ Only one auto-search
- ✅ No duplicate matching attempts
- ✅ Clean reconnect

---

## Test 7: Both Users Disconnect ❌→❌

**What it tests**: Mutual disconnect doesn't create duplicate matches

**Steps**:
1. Browser A and B connect
2. **Both**: Click "End" at same time

**Expected**:
1. Both exit to dashboard
2. Neither auto-reconnects
3. No hanging matches in database

**Success Criteria**:
- ✅ Both exit cleanly
- ✅ No auto-reconnect for either
- ✅ No duplicate matches

---

## Verification Checklist

After each test, verify:

### UI State
- [ ] Correct message shown ("Partner disconnected" vs "Searching")
- [ ] Video controls hidden when searching
- [ ] Local video visible throughout auto-next
- [ ] Overlay shown/hidden correctly

### Console Logs
- [ ] No unexpected errors
- [ ] Correct disconnect type logged (user-initiated vs remote)
- [ ] Auto-next delay logged (1.5 seconds)
- [ ] Flag states logged correctly

### Database State
Check in Supabase Dashboard:
```sql
SELECT user_id, is_searching, matched_with, session_state
FROM active_sessions
WHERE user_id IN ('<userA-id>', '<userB-id>')
ORDER BY last_heartbeat DESC;
```

**Expected after auto-next**:
- User A: `is_searching: true`, `matched_with: null`, `session_state: 'searching'`
- User B: `is_searching: false`, `matched_with: null`, `session_state: 'idle'`

---

## Diagnostic Commands

### Check Current State (Browser Console)

```javascript
// Check flags
console.log('userInitiatedDisconnect:', userInitiatedDisconnect);
console.log('isHandlingDisconnect:', isHandlingDisconnect);
console.log('autoNextTimeout:', autoNextTimeout);

// Check WebRTC state
if (webrtcManager?.peerConnection) {
    console.log('connectionState:', webrtcManager.peerConnection.connectionState);
    console.log('iceConnectionState:', webrtcManager.peerConnection.iceConnectionState);
}

// Check local stream
if (webrtcManager?.localStream) {
    console.log('Local tracks:', webrtcManager.localStream.getTracks());
}
```

---

## Success Metrics

### Overall Test Pass Criteria

✅ Test 1: Auto-next works (remote disconnect)  
✅ Test 2: No auto-next on local End  
✅ Test 3: Manual Next still works  
✅ Test 4: Report cancels auto-next  
✅ Test 5: Race condition handled  
✅ Test 6: Duplicate disconnects handled  
✅ Test 7: Mutual disconnect handled  

### Performance Metrics

- Auto-next delay: ~1.5 seconds
- Local stream: Stays active (no re-permission)
- Search start: Within 2 seconds of disconnect
- Next match: Within 5-10 seconds total

---

## Common Issues

### Issue: Auto-next not triggering

**Check**:
1. Browser A console: `userInitiatedDisconnect` should be `false`
2. Connection state should change to `'disconnected'` or `'failed'`
3. `handleRemoteDisconnect()` should be called

**Fix**: Hard refresh browser (Cmd+Shift+R / Ctrl+Shift+F5)

### Issue: Auto-next triggers when user clicks End

**Check**:
1. Browser console: Should see "User-initiated disconnect"
2. `userInitiatedDisconnect` should be `true`

**Fix**: Verify button handler sets flag before calling endCall()

### Issue: Multiple auto-next attempts

**Check**:
1. Browser console: Should see "Already handling disconnect, skipping..."
2. `isHandlingDisconnect` should prevent duplicates

**Fix**: Verify flag is reset in `startSearching()`

### Issue: Camera stops during auto-next

**Check**:
1. `cleanupConnection()` should NOT call `webrtcManager.close()`
2. Only peer connection and signaling should close

**Fix**: Verify `cleanupConnection()` preserves local stream

---

## Full Test Flow (Complete Scenario)

1. **Browser A**: Sign in as User A, go to video-chat
2. **Browser B**: Sign in as User B, go to video-chat
3. Both click Start → Connect
4. Browser B clicks End → Browser A auto-searches
5. **Browser C**: Sign in as User C, go to video-chat
6. Browser C clicks Start → Matches with Browser A
7. Browser A clicks Next → Manual search
8. Browser C matches with someone else
9. Browser A clicks End → Exits to dashboard

**Expected**: All transitions smooth, no manual Next clicks except step 7

---

## Documentation

Full details: `AUTO-NEXT-FEATURE.md`
