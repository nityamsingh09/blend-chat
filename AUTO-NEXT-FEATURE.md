# Automatic Next-User Matching Feature

## Overview

Automatically find the next stranger when the remote user disconnects, eliminating the need for manual "Next" clicks.

---

## How It Works

### 1. Remote User Disconnects

When the remote user clicks "End" or loses connection:
1. WebRTC `connectionState` changes to `'disconnected'` or `'failed'`
2. `handleRemoteDisconnect()` is called
3. UI shows: "Partner disconnected. Finding your next stranger..."
4. Current connection is cleaned up (peer connection, signaling, remote stream)
5. **Local camera/mic stream stays active**
6. After 1.5 second delay, automatically starts searching for next match

### 2. User-Initiated Actions

When the local user clicks "Next", "End", or "Report":
1. `userInitiatedDisconnect` flag is set to `true`
2. Any pending auto-next timeout is cancelled
3. Normal disconnect flow happens (no auto-reconnect)

### 3. Protection Against Duplicate Matches

- `isHandlingDisconnect` flag prevents duplicate disconnect handling
- `autoNextTimeout` can be cancelled if user takes action during delay
- Each new search resets flags to default state

---

## State Variables

### `userInitiatedDisconnect` (Boolean)
- **Purpose**: Track if the local user clicked End/Next/Report
- **Default**: `false`
- **Set to `true`**: When user clicks End, Next, Report, or Cancel
- **Reset to `false`**: When starting new search (after clicking Next)

### `autoNextTimeout` (Number)
- **Purpose**: Store the timeout ID for the 1.5-second delay
- **Default**: `null`
- **Set**: When scheduling auto-next
- **Cleared**: When user takes action or timeout completes

### `isHandlingDisconnect` (Boolean)
- **Purpose**: Prevent duplicate disconnect handling
- **Default**: `false`
- **Set to `true`**: When `handleRemoteDisconnect()` starts
- **Reset to `false`**: After timeout completes or when starting new search

---

## Functions

### `handleRemoteDisconnect()`

**Called when**: Remote user disconnects (not user-initiated)

**Flow**:
1. Check if already handling disconnect (prevent duplicates)
2. Set `isHandlingDisconnect = true`
3. Show status: "Partner disconnected. Finding your next stranger..."
4. Call `cleanupConnection()` to close peer/signaling but keep local stream
5. Wait 1.5 seconds
6. If user didn't click End during delay, call `startSearching()`

### `handleDisconnect()`

**Called when**: User manually ends call

**Flow**:
1. Set `userInitiatedDisconnect = true`
2. Cancel any pending `autoNextTimeout`
3. Call `endCall()` (full cleanup including local stream)

### `cleanupConnection()`

**Purpose**: Clean up current connection without stopping local stream

**Flow**:
1. Stop remote video tracks
2. Close peer connection
3. Unsubscribe from signaling channel
4. **Keep local stream alive** for next match
5. End match in database
6. Clear `matchedUser`

### `endCall()`

**Purpose**: Full cleanup including local stream

**Flow**:
1. Close WebRTC manager (stops local stream)
2. End match in database
3. Clear `matchedUser`

---

## Connection State Detection

### WebRTC Connection States

**`'connected'`**: Users are connected
- UI shows video controls
- Overlay hidden

**`'disconnected'`**: Remote user left or network issue
- If `userInitiatedDisconnect = false`: Auto-reconnect
- If `userInitiatedDisconnect = true`: Don't auto-reconnect

**`'failed'`**: Connection establishment failed
- Same logic as `'disconnected'`

**`'closed'`**: Connection intentionally closed
- Logged but no action (cleanup already done)

### Intentional vs Unintentional Disconnect

**Intentional (Don't auto-reconnect)**:
- User clicks "End" button
- User clicks "Next" button
- User clicks "Report" button
- User clicks "Cancel Search"

**Unintentional (Auto-reconnect)**:
- Remote user clicks "End"
- Remote user loses network
- Browser crash/close on remote side
- Connection timeout

---

## Button Behaviors

### End Button
```javascript
userInitiatedDisconnect = true;
clearTimeout(autoNextTimeout);
await endCall();
window.location.href = '/dashboard.html';
```
**Result**: Exit to dashboard, no auto-reconnect

### Next Button
```javascript
userInitiatedDisconnect = true;
clearTimeout(autoNextTimeout);
await endCall();
userInitiatedDisconnect = false;  // Reset for next search
startSearching();
```
**Result**: Manual next match, no auto-reconnect from current disconnect

### Report Button
```javascript
userInitiatedDisconnect = true;
clearTimeout(autoNextTimeout);
reportModal.style.display = 'flex';
```
**Result**: Show report modal, cancel any pending auto-next

### Cancel Button (During Search)
```javascript
userInitiatedDisconnect = true;
clearTimeout(autoNextTimeout);
await MatchingHelper.stopSearching(currentUser.id);
window.location.href = '/dashboard.html';
```
**Result**: Exit to dashboard

---

## UI Messages

### During Auto-Next
```
Overlay: visible
Status: "Partner disconnected"
Subtext: "Finding your next stranger..."
Video controls: hidden
```

### During Manual Search
```
Overlay: visible
Status: "Searching for someone to chat with..."
Subtext: "This usually takes just a few seconds"
Video controls: hidden
```

---

## Testing Scenarios

### Scenario 1: Remote Disconnect (Auto-Next)

**Setup**: User A and User B connected

**Steps**:
1. User B clicks "End"
2. User A's connection state → `'disconnected'`
3. User A sees: "Partner disconnected. Finding your next stranger..."
4. After 1.5s, User A automatically searches
5. User A matches with User C
6. User A and User C connect

**Expected**:
- ✅ User A never clicks "Next"
- ✅ Local stream stays active throughout
- ✅ Automatic search after 1.5s delay
- ✅ Connection to User C succeeds

### Scenario 2: User Clicks End (No Auto-Next)

**Setup**: User A and User B connected

**Steps**:
1. User A clicks "End"
2. `userInitiatedDisconnect = true`
3. User A redirected to dashboard

**Expected**:
- ✅ No auto-reconnect
- ✅ Clean exit to dashboard
- ✅ Local stream stopped

### Scenario 3: User Clicks Next (Manual Next)

**Setup**: User A and User B connected

**Steps**:
1. User A clicks "Next"
2. `userInitiatedDisconnect = true`
3. Connection closes
4. `userInitiatedDisconnect = false` (reset)
5. Manual search starts

**Expected**:
- ✅ No auto-reconnect from disconnect
- ✅ Manual search immediately starts
- ✅ User A matches with new partner

### Scenario 4: Race Condition - User Clicks End During Auto-Next Delay

**Setup**: User A connected to User B, User B disconnects

**Steps**:
1. User B clicks "End"
2. User A enters 1.5s delay
3. During delay, User A clicks "End"
4. `userInitiatedDisconnect = true`
5. `autoNextTimeout` cancelled
6. User A exits to dashboard

**Expected**:
- ✅ Auto-next cancelled
- ✅ User A exits cleanly
- ✅ No search starts

### Scenario 5: Both Users Disconnect Simultaneously

**Setup**: User A and User B connected

**Steps**:
1. User A clicks "End"
2. User B clicks "End" at same time
3. Both set `userInitiatedDisconnect = true`

**Expected**:
- ✅ Neither user auto-reconnects
- ✅ Both exit cleanly
- ✅ No duplicate matches created

---

## Implementation Details

### Local Stream Preservation

**Why**: Keeps camera/mic active for next match, avoiding re-permission prompts

**How**: `cleanupConnection()` doesn't call `webrtcManager.close()`, only closes peer connection and signaling

**Code**:
```javascript
// Stop remote stream
if (remoteVideo.srcObject) {
    remoteVideo.srcObject.getTracks().forEach(track => track.stop());
    remoteVideo.srcObject = null;
}

// Close peer connection
if (webrtcManager.peerConnection) {
    webrtcManager.peerConnection.close();
}

// Keep local stream alive
console.log('[UI] Keeping local stream active for next match');
```

### Delay Timing

**Duration**: 1.5 seconds

**Why**: 
- Gives user time to see disconnect message
- Prevents jarring instant reconnect
- Allows user to click End if they don't want next match

**Code**:
```javascript
autoNextTimeout = setTimeout(async () => {
    if (!userInitiatedDisconnect) {
        startSearching();
    }
}, 1500);
```

---

## Edge Cases Handled

### 1. Multiple Disconnect Events
**Protection**: `isHandlingDisconnect` flag
**Result**: Only first event is processed

### 2. User Action During Delay
**Protection**: Check `userInitiatedDisconnect` before starting search
**Result**: Auto-next cancelled if user clicks End

### 3. Connection Failure vs Disconnect
**Handling**: Both trigger auto-reconnect (unless user-initiated)
**Result**: User gets next match whether remote user ended or connection failed

### 4. Report Button During Auto-Next
**Handling**: Sets `userInitiatedDisconnect = true` and cancels timeout
**Result**: Report modal shows, no auto-next

### 5. Network Fluctuations
**Current**: Any `'disconnected'` state triggers auto-reconnect
**Future Enhancement**: Could add ICE state checking to distinguish temporary network issues from real disconnects

---

## Files Changed

| File | Changes |
|------|---------|
| `video-chat.html` | ✅ Added state variables for auto-next |
| | ✅ Added `handleRemoteDisconnect()` function |
| | ✅ Added `cleanupConnection()` function |
| | ✅ Modified `handleDisconnect()` to set user-initiated flag |
| | ✅ Updated connection state change handler |
| | ✅ Updated all button handlers to set flags |
| | ✅ Updated `startSearching()` to reset flags |

---

## Configuration

### Adjustable Parameters

**Auto-next delay**: Currently 1500ms (1.5 seconds)
```javascript
setTimeout(() => { ... }, 1500);
```

**To change**: Modify the timeout value in `handleRemoteDisconnect()`

---

## Success Criteria

✅ Remote disconnect triggers auto-search after 1.5s  
✅ User "End" click does NOT trigger auto-search  
✅ User "Next" click does manual search, not auto-search  
✅ User "Report" click cancels pending auto-search  
✅ Local stream stays active between matches  
✅ No duplicate auto-reconnect attempts  
✅ Race conditions handled (user action during delay)  
✅ Both users don't create duplicate matches  
✅ Existing matching logic unchanged  
✅ Existing RLS security unchanged  

---

## Future Enhancements

1. **Network vs Intentional Detection**: Use ICE connection state to distinguish temporary network issues from real disconnects
2. **Configurable Delay**: Allow user to set auto-next delay in settings
3. **Auto-Next Toggle**: Add user preference to enable/disable auto-next
4. **Connection Quality Indicator**: Show if disconnect was likely due to poor connection
5. **Reconnect Attempt**: Try to reconnect to same user briefly before finding next
