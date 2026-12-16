# Testing Guide - Two-User Video Match

## Prerequisites

### 1. Supabase Setup
Run these SQL files in order in Supabase SQL Editor:
1. `supabase/schema.sql` (if not already run)
2. `supabase/rls-and-matching-rpc.sql` (if not already run)
3. `supabase/enable-realtime.sql` (**IMPORTANT**: Ensures Realtime works)

### 2. Two Test Accounts
Create two accounts with:
- Different email addresses
- Completed profiles (name, gender, photo)
- Both verified and active

### 3. Two Browser Contexts
Option A: Two different browsers (Chrome + Firefox)
Option B: Regular window + Incognito window
Option C: Two different browser profiles

---

## Test 1: Basic Matching (Two Users)

### Setup
1. **Browser A**: Sign in as User 1
2. **Browser B**: Sign in as User 2
3. Open browser console in BOTH (F12 → Console tab)

### Test Steps
1. **Browser A**: Navigate to `/video-chat.html` → Click "Start"
   - **Expect**: "Searching for someone to chat with..."
   - **Console**: Should see subscription and polling messages

2. **Browser B**: Navigate to `/video-chat.html` → Click "Start"
   - **Within 1-2 seconds both browsers should show**: "Match found! Connecting..."

### Expected Console Logs

**Browser A** (User who was searching first):
```
[Matching] Starting search for user: <userA-id>
[Matching] ✓ User is now searching
[Matching] No immediate match, waiting...
[Matching] Subscribing to updates for user: <userA-id>
[Matching] Subscription status: SUBSCRIBED
[Matching] 🔄 Polling own session state...
[Matching] 🔄 Polling own session state...
[Matching] 🔔 Realtime update received: { matched_with: <userB-id>, ... }
  OR
[Matching] 🎯 Match detected via polling!
[Matching] ✓ Match found with: <userB-id>
[UI] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[UI] Match found!
[UI] Current user ID: <userA-id>
[UI] Match user_id: <userB-id>
[UI] Role: INITIATOR (or RESPONDER based on UUID comparison)
```

**Browser B** (User who triggered match):
```
[Matching] Starting search for user: <userB-id>
[Matching] ✓ User is now searching
[Matching] Looking for match for user: <userB-id>
[Matching] Found candidates: 1
[Matching] Creating match: <userB-id> <-> <userA-id>
[Matching] RPC error: (should be none)
[Matching] ✓ Match created via RPC
[Matching] ✓ Immediate match found: <userA-id>
[UI] Match found!
[UI] Role: RESPONDER (or INITIATOR)
```

### Success Criteria
✅ Both browsers leave "Searching..." screen simultaneously (within 1-2s)
✅ Both show "Match found! Connecting..."
✅ Both initialize WebRTC with same partner ID
✅ No console errors about "already matched" or "user not searching"

---

## Test 2: WebRTC Connection

### After Match Detection (continuing from Test 1)

**Both browsers should show:**
1. "Match found! Connecting..." overlay
2. Local video preview (your camera)
3. Console logs about WebRTC initialization

### Expected Console Logs (Both Browsers)

```
[UI] Initiating WebRTC connection...
[WebRTC] ✓ Local video stream assigned
[WebRTC] ━━━ Local ICE candidate generated
[WebRTC] Candidate type: host
[WebRTC] Sending signal: ice_candidate to <partnerId>
[WebRTC] ━━━ Remote track received: video
[WebRTC] ✓ Remote stream assigned to video element
[WebRTC] ✓ Remote video playing
[WebRTC] ━━━ Signaling state changed to: stable
[WebRTC] ━━━ ICE connection state changed to: connected
[UI] ━━━ Connection state changed to: connected
[UI] ✅ Showing connected UI
```

### Expected UI Changes
1. Overlay hides: "Match found! Connecting..." disappears
2. Video controls appear: Mic, Camera, Next, End Call, Report buttons
3. Partner name shows: "Connected"
4. **Both users see each other's video**

### Success Criteria
✅ Both users see local video (self)
✅ Both users see remote video (partner) within 5-10 seconds
✅ Audio works both ways
✅ No "Connection timeout" or "Connection failed" alerts
✅ Connection state shows "connected" in console

---

## Test 3: Cancel Search (Before Match)

### Setup
1. **Browser A**: Click Start
2. **Wait** ~2 seconds (do NOT start Browser B)
3. **Browser A**: Click "Cancel" button

### Expected Behavior
✅ Redirected to `/dashboard.html`
✅ Console shows:
```
[Matching] Stopping search for user: <userId>
[Matching] ✓ Polling interval cleared
[Matching] ✓ Realtime subscription cleared
[Matching] ✓ Stopped searching
```

### Verify Database
In Supabase SQL Editor:
```sql
SELECT user_id, is_searching, session_state, matched_with 
FROM active_sessions 
WHERE user_id = '<userA-id>';
```

**Expected**: `is_searching: false`, `session_state: 'idle'`, `matched_with: null`

---

## Test 4: End Call (After Connection)

### Setup
1. Complete Test 1 and Test 2 (both users connected)
2. **Browser A**: Click "End Call" button

### Expected Behavior

**Browser A**:
✅ Redirected to `/dashboard.html`
✅ Console shows WebRTC cleanup and session update

**Browser B**:
✅ Alert: "The other person has disconnected."
✅ Redirected to `/dashboard.html` after clicking OK
✅ Console shows disconnect detection

---

## Test 5: Next Button (Find New Match)

### Setup
1. Complete Test 1 and Test 2 (both users connected)
2. **Browser A**: Click "Next" button

### Expected Behavior
✅ Current call ends
✅ Immediately starts searching for new match
✅ Shows "Searching..." screen again
✅ Browser B gets disconnect alert
✅ Browser A can match with a third user (Browser C)

---

## Troubleshooting

### Both users matched in DB but only one browser shows "Connecting..."

**Diagnosis**:
```sql
-- Check database state
SELECT user_id, is_searching, matched_with, session_state, last_heartbeat
FROM active_sessions
WHERE user_id IN ('<userA-id>', '<userB-id>');
```

**Expected**: Both have `matched_with` pointing to each other, `session_state: 'matched'`

**Check in browser console**:
```javascript
// In the browser that's stuck on "Searching..."
window.supabaseClient.getChannels()
// Should show: [{ topic: "matching-<userId>", state: "joined" }]
```

**Solutions**:
1. Run `supabase/enable-realtime.sql` to enable Realtime
2. Check Network tab: Should see WebSocket connection to `realtime-v1.supabase.co`
3. Check if RLS policies allow reading own session:
   ```sql
   SELECT * FROM active_sessions WHERE user_id = auth.uid();
   ```

### "Match found! Connecting..." but videos don't appear

This is a **WebRTC issue**, not a matching issue (matching worked!).

**Check console for**:
- ICE connection state: should become "connected"
- Signaling state: should become "stable"
- Remote tracks received: should see "video" and "audio"

**Common causes**:
- Firewall blocking WebRTC
- No TURN server (restrictive NAT)
- Camera/mic permissions denied

**Quick test**:
```javascript
// In console of stuck browser
navigator.mediaDevices.getUserMedia({ video: true, audio: true })
  .then(stream => console.log('✓ Media OK', stream.getTracks()))
  .catch(err => console.error('✗ Media error:', err));
```

### RPC error: "You are not searching"

**Cause**: Race condition - user clicked Start, found match, but clicked Start again

**Solution**: Already handled with session state checks. If persistent, check:
```sql
SELECT * FROM active_sessions WHERE user_id = '<userId>';
```

Manually reset if stuck:
```sql
UPDATE active_sessions 
SET is_searching = false, matched_with = NULL, session_state = 'idle'
WHERE user_id = '<userId>';
```

---

## Performance Expectations

| Event | Expected Time | Fallback Time |
|-------|---------------|---------------|
| Realtime match detection | 100-500ms | 1.5s (polling) |
| Match → WebRTC init | Immediate | - |
| ICE candidates exchange | 1-3s | - |
| Connection established | 3-10s | 30s timeout |
| Video visible | 5-15s total | - |

### If connection takes >30 seconds
❌ Connection timeout fires
❌ Alert: "Connection timeout. The other user may have left..."
❌ Both users returned to dashboard

---

## Success Metrics

**Matching Success**:
- ✅ Both users detect match within 1-2 seconds
- ✅ No "already matched" or "not searching" errors
- ✅ Database shows both `matched_with` correctly

**Connection Success**:
- ✅ Both users see each other's video within 10 seconds
- ✅ Audio works bidirectionally
- ✅ Controls (mic/camera toggle) work
- ✅ No browser console errors

**Cleanup Success**:
- ✅ Cancel stops search and cleans up subscriptions
- ✅ End call updates database correctly
- ✅ Next button starts new search
- ✅ No memory leaks (intervals cleared)
