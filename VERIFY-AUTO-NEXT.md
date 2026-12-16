# Auto-Next Verification Checklist

## Quick Test (2 Minutes)

### Setup
- **Browser A**: User A signed in
- **Browser B**: User B signed in (incognito/different browser)

---

## Critical Test: Remote Video Clearing

### Test Steps
1. Both browsers: Start matching, connect
2. **Browser B**: Click "End" button
3. **Browser A**: Watch the remote video area

### Expected Behavior (User A)

**Within 100ms**:
- ✅ Remote video **instantly goes black/blank**
- ✅ No frozen frame of User B visible
- ✅ No audio from User B

**Within 200ms**:
- ✅ Overlay appears with message: "Stranger disconnected"
- ✅ Subtext: "Finding next person..."
- ✅ Video controls hidden

**After 1.5 seconds**:
- ✅ Message changes to: "Searching for someone to chat with..."
- ✅ No manual "Next" click required

**After match found**:
- ✅ "Match found! Connecting..."
- ✅ New user's video appears
- ✅ No remnants of previous user

---

## Console Verification (Browser A)

### Must See These Logs

```
[UI] ⚠️  Connection disconnected
[UI] Remote user disconnected - preparing auto-next
[UI] Immediately clearing remote video
[UI] Clearing remote video stream
[UI] Stopped remote track: video
[UI] Stopped remote track: audio
[UI] Keeping local stream active for next match
[UI] ✓ Signaling messages cleaned
[UI] ✓ Connection cleanup complete
[UI] Starting automatic next match...
```

### Must NOT See

❌ "The other person has disconnected" alert  
❌ Errors about null references  
❌ Multiple "handling disconnect" messages  
❌ Errors cleaning signaling messages  

---

## Browser DevTools Verification

### Immediately After Disconnect

Open Browser A console and check:

```javascript
// Check remote video is cleared
console.log('Remote srcObject:', remoteVideo.srcObject);
// Expected: null

// Check no tracks exist
if (remoteVideo.srcObject) {
    console.log('Remote tracks:', remoteVideo.srcObject.getTracks());
    // Should NOT reach here if srcObject is null
}

// Check local stream still active
console.log('Local srcObject:', localVideo.srcObject);
// Expected: MediaStream with active tracks

console.log('Local tracks:', localVideo.srcObject?.getTracks());
// Expected: Array with 2 tracks (video, audio), both active
```

### During Transition (1.5s delay)

```javascript
// Check flags
console.log('isHandlingDisconnect:', isHandlingDisconnect);
// Expected: true

console.log('userInitiatedDisconnect:', userInitiatedDisconnect);
// Expected: false

console.log('autoNextTimeout:', autoNextTimeout);
// Expected: Number (timeout ID)
```

### After Auto-Search Starts

```javascript
console.log('isHandlingDisconnect:', isHandlingDisconnect);
// Expected: false

console.log('webrtcManager:', webrtcManager);
// Expected: null (until new match found)

console.log('matchedUser:', matchedUser);
// Expected: null (until new match found)
```

---

## Visual Verification

### Remote Video Element

**After disconnect, remote video should**:
- ✅ Show completely black/blank screen
- ✅ NOT show frozen frame
- ✅ NOT show pixelated/corrupted video
- ✅ Have readyState = 0 (HAVE_NOTHING)

**Check in Elements tab**:
```html
<video id="remoteVideo">
  <!-- Should have no source -->
  <!-- srcObject should be null in JS -->
</video>
```

### Overlay Message

**Should display**:
```
Stranger disconnected
Finding next person...
```

**Should NOT display**:
- ❌ "Partner disconnected" (old wording)
- ❌ Alert popup
- ❌ Error messages

---

## Edge Case Tests

### Test 1: User Clicks End During Transition

**Steps**:
1. User B disconnects
2. Within 1.5s, User A clicks "End"

**Expected**:
- ✅ Exits to dashboard
- ✅ No search starts
- ✅ Console: "Cancelled pending auto-next"

### Test 2: Rapid Consecutive Disconnects

**Steps**:
1. User A connects to User B
2. User B ends → User A auto-searches
3. User A connects to User C
4. User C ends immediately → User A auto-searches again

**Expected**:
- ✅ Each transition clears video
- ✅ No video mixing
- ✅ No duplicate cleanups
- ✅ Console: Only one cleanup per disconnect

### Test 3: User Clicks Next (Manual)

**Steps**:
1. User A and B connected
2. User A clicks "Next"

**Expected**:
- ✅ Immediate search (no 1.5s delay)
- ✅ Message: "Searching for someone to chat with..."
- ✅ Console: "User-initiated disconnect"

---

## Database Verification

### Check Signaling Cleanup

After disconnect, check Supabase:

```sql
-- Should have NO old messages
SELECT * FROM signaling
WHERE sender_id = '<userA-id>' 
   OR receiver_id = '<userA-id>'
ORDER BY created_at DESC;
```

**Expected**: 0 rows (or only new messages from next match)

### Check Match State

```sql
SELECT user_id, is_searching, matched_with, session_state
FROM active_sessions
WHERE user_id = '<userA-id>';
```

**Expected after auto-search starts**:
- `is_searching: true`
- `matched_with: null`
- `session_state: 'searching'`

---

## Performance Checks

### Timing Verification

**Use browser console to measure**:

```javascript
// Before disconnect
const disconnectTime = Date.now();

// After remote video clears
const clearTime = Date.now();
console.log('Video clear time:', clearTime - disconnectTime, 'ms');
// Expected: < 100ms

// After auto-search starts
const searchTime = Date.now();
console.log('Auto-search delay:', searchTime - disconnectTime, 'ms');
// Expected: ~1500ms
```

### Memory Check

**Before first connection**:
```javascript
performance.memory.usedJSHeapSize
```

**After 5 auto-next cycles**:
```javascript
performance.memory.usedJSHeapSize
```

**Expected**: Similar values (no major memory leak)

---

## Common Issues and Fixes

### Issue: Remote video shows frozen frame

**Check**:
```javascript
console.log('Remote srcObject:', remoteVideo.srcObject);
console.log('Remote tracks:', remoteVideo.srcObject?.getTracks());
```

**If srcObject is not null**: Video wasn't cleared properly

**Fix**: Verify `handleRemoteDisconnect()` has immediate clearing code

### Issue: Audio from previous user continues

**Check**:
```javascript
remoteVideo.srcObject?.getAudioTracks().forEach(track => {
    console.log('Track:', track.id, 'State:', track.readyState);
});
```

**If tracks exist and are "live"**: Tracks weren't stopped

**Fix**: Ensure `track.stop()` is called on all tracks

### Issue: "Already handling disconnect" spam

**Check**:
```javascript
console.log('isHandlingDisconnect:', isHandlingDisconnect);
```

**If stuck at true**: Flag never reset

**Fix**: Ensure flag is reset in `startSearching()` and after timeout

### Issue: Auto-search doesn't start

**Check**:
```javascript
console.log('userInitiatedDisconnect:', userInitiatedDisconnect);
console.log('autoNextTimeout:', autoNextTimeout);
```

**If timeout is null**: Not scheduled

**Fix**: Check `handleRemoteDisconnect()` is being called

---

## Success Criteria Summary

**Video Clearing**:
- ✅ Remote video clears within 100ms
- ✅ No frozen frames
- ✅ No audio leakage

**Automatic Search**:
- ✅ Starts after ~1.5s
- ✅ No manual action needed
- ✅ Works repeatedly

**Cleanup**:
- ✅ All tracks stopped
- ✅ Peer connection closed
- ✅ Signaling deleted
- ✅ No memory leaks

**User Control**:
- ✅ End button stops auto-search
- ✅ Next button does manual search
- ✅ Report cancels auto-search

**Messages**:
- ✅ "Stranger disconnected. Finding next person..."
- ✅ No alert popups

---

## Final Approval Test

**Complete user flow**:

1. User A starts → matches with User B → connects ✅
2. User B ends → User A's video clears instantly ✅
3. User A sees "Stranger disconnected" message ✅
4. After 1.5s, User A auto-searches ✅
5. User A matches with User C → connects ✅
6. User A clicks "Next" → manual search ✅
7. User A matches with User D → connects ✅
8. User A clicks "End" → exits to dashboard ✅

**All checkmarks passed**: Feature is working correctly! ✅

---

## Documentation

Full details: `AUTO-NEXT-COMPLETE.md`
Test scenarios: `TEST-AUTO-NEXT.md`
