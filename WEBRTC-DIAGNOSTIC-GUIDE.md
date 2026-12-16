# WebRTC Connection Diagnostic Guide

## Expected Console Log Sequence

### Browser A (Responder - Receives match second)

```
[Matching] Starting search for user: <uuid-A>
[Matching] ✓ User is now searching
[Matching] Looking for match...
[Matching] No available matches found

[Matching] ✓ Match found with: <uuid-B>
[UI] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[UI] Match found!
[UI] Role: RESPONDER
[UI] Initiating WebRTC connection...

[WebRTC] ✓ Local video stream assigned
[WebRTC] ✓ Peer connection created and configured
[WebRTC] Local tracks added: 2

[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] Subscribing to signaling channel
[WebRTC] My ID: <uuid-A>
[WebRTC] Remote ID: <uuid-B>
[WebRTC] Role: RESPONDER
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[WebRTC] Signaling subscription status: SUBSCRIBED

[WebRTC] ◄─ Signal received: offer from <uuid-B>
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] RESPONDER: Received offer
[WebRTC] ✓ Remote description (offer) set
[WebRTC] ✓ Local description (answer) set
[WebRTC] ✓ Answer sent to <uuid-B>
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[WebRTC] Processing 0 queued ICE candidates

[WebRTC] ◄─ Signal received: ice_candidate from <uuid-B>
[WebRTC] ━━━ Processing remote ICE candidate
[WebRTC] ✓ ICE candidate added immediately

[WebRTC] ━━━ ICE state: checking
[WebRTC] ━━━ ICE state: connected
[WebRTC] ✅ ICE CONNECTION READY

[WebRTC] ━━━ Connection state: connected
[WebRTC] ✅ PEER CONNECTION ESTABLISHED

[WebRTC] ━━━ Remote track received: video
[WebRTC] ✓ Remote stream assigned to video element
[WebRTC] ✓ Remote video playing

[WebRTC] ━━━ Remote track received: audio

[UI] ✅ Showing connected UI
```

### Browser B (Initiator - Creates match)

```
[Matching] Starting search for user: <uuid-B>
[Matching] ✓ User is now searching
[Matching] Looking for match...
[Matching] Found candidates: 1
[Matching] ✓ Match created with: <uuid-A>
[Matching] ✓ Match created via RPC
[Matching] Room ID: room-...

[UI] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[UI] Match found!
[UI] Role: INITIATOR
[UI] Initiating WebRTC connection...

[WebRTC] ✓ Local video stream assigned
[WebRTC] ✓ Peer connection created and configured
[WebRTC] Local tracks added: 2

[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] Subscribing to signaling channel
[WebRTC] My ID: <uuid-B>
[WebRTC] Remote ID: <uuid-A>
[WebRTC] Role: INITIATOR
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[WebRTC] Signaling subscription status: SUBSCRIBED
[WebRTC] Subscription ready, creating offer in 1 second...

[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] INITIATOR: Creating offer...
[WebRTC] ✓ Local description (offer) set
[WebRTC] ✓ Offer sent to <uuid-A>
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[WebRTC] ◄─ Signal received: answer from <uuid-A>
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] INITIATOR: Received answer
[WebRTC] ✓ Remote description (answer) set
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[WebRTC] ◄─ Signal received: ice_candidate from <uuid-A>
[WebRTC] ━━━ Processing remote ICE candidate
[WebRTC] ✓ ICE candidate added immediately

[WebRTC] ━━━ ICE state: checking
[WebRTC] ━━━ ICE state: connected
[WebRTC] ✅ ICE CONNECTION READY

[WebRTC] ━━━ Connection state: connected
[WebRTC] ✅ PEER CONNECTION ESTABLISHED

[WebRTC] ━━━ Remote track received: video
[WebRTC] ✓ Remote stream assigned to video element
[WebRTC] ✓ Remote video playing

[WebRTC] ━━━ Remote track received: audio

[UI] ✅ Showing connected UI
```

---

## Common Issues and Diagnostic Steps

### Issue 1: Stuck at "Match found! Connecting..."

**Symptoms:**
- Match is created successfully
- UI shows "Match found! Connecting..."
- Never progresses to "Connected"
- No remote video appears

**Check Console For:**

#### Problem A: Offer Not Sent
```
✅ [WebRTC] Signaling subscription status: SUBSCRIBED
❌ Missing: [WebRTC] INITIATOR: Creating offer...
```

**Solution:** The initiator's offer creation may have failed. Check for JavaScript errors.

#### Problem B: Offer Not Received
```
✅ Browser B: [WebRTC] ✓ Offer sent
❌ Browser A: No "Signal received: offer" log
```

**Diagnostic Steps:**
1. Check Supabase Realtime is enabled
2. Verify signaling table RLS policies allow both users to read/write
3. Check signaling subscription filter matches receiver_id correctly
4. Inspect signaling table in Supabase dashboard

**SQL to check signaling table:**
```sql
SELECT sender_id, receiver_id, signal_type, created_at 
FROM signaling 
ORDER BY created_at DESC 
LIMIT 10;
```

#### Problem C: Answer Not Sent
```
✅ [WebRTC] RESPONDER: Received offer
❌ Missing: [WebRTC] ✓ Answer sent
```

**Check for errors:** Look for "Handle offer error" in console.

#### Problem D: ICE Candidates Not Exchanged
```
✅ [WebRTC] ✓ Offer sent
✅ [WebRTC] ✓ Answer received
✅ [WebRTC] ━━━ Local ICE candidate generated
❌ Missing: [WebRTC] ◄─ Signal received: ice_candidate
```

**This means:** ICE candidates are being generated but not received by the other peer.

**Check:**
- Signaling messages are being inserted into database
- RLS policies allow reading ice_candidate signals
- Both users are subscribed to signaling channel

---

### Issue 2: ICE Connection Fails

**Symptoms:**
```
[WebRTC] ━━━ ICE state: checking
[WebRTC] ━━━ ICE state: failed
[WebRTC] ❌ ICE connection failed - may need TURN servers
```

**Root Cause:** Network restrictions prevent direct peer-to-peer connection.

**Solutions:**
1. **Test on same network first** - Both browsers on same WiFi
2. **Configure TURN servers** - Required for restrictive networks
3. **Check firewall settings** - Ensure WebRTC ports not blocked

**TURN Server Configuration (in supabase.js):**
```javascript
const ICE_SERVERS = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        {
            urls: 'turn:your-turn-server.com:3478',
            username: 'your-username',
            credential: 'your-credential'
        }
    ]
};
```

---

### Issue 3: Remote Video Not Appearing

**Symptoms:**
- Connection state shows "connected"
- ICE state shows "connected"
- No remote video visible

**Check Console For:**

#### Problem A: No ontrack Event
```
✅ [WebRTC] ━━━ Connection state: connected
❌ Missing: [WebRTC] ━━━ Remote track received
```

**This means:** No remote tracks are being received.

**Check:**
1. Remote peer added their local stream tracks to peer connection
2. Tracks were added BEFORE creating offer (initiator) or answer (responder)

**Verify local tracks added:**
```
✅ [WebRTC] Local tracks added: 2
```

If this shows 0, the user didn't grant camera/mic permissions.

#### Problem B: Track Received But Not Displayed
```
✅ [WebRTC] ━━━ Remote track received: video
✅ [WebRTC] ✓ Remote stream assigned to video element
❌ [WebRTC] Remote video play error: ...
```

**This means:** Browser autoplay policy blocked video.

**Check Error Message:**
- "play() failed because the user didn't interact with the document first"
- Solution: User must click something before video plays, or use muted autoplay

#### Problem C: Video Element Not Configured
```html
<!-- ❌ Wrong -->
<video id="remoteVideo"></video>

<!-- ✅ Correct -->
<video id="remoteVideo" autoplay playsinline></video>
```

**Required attributes:**
- `autoplay` - Start playing immediately
- `playsinline` - Play inline on mobile (not fullscreen)
- **NO** `muted` on remote video (only local preview should be muted)

---

### Issue 4: Connection Works But No Audio

**Symptoms:**
- Video visible
- Connection established
- No audio heard

**Check:**
1. **Remote video not muted:**
   ```javascript
   console.log('Remote video muted:', remoteVideo.muted);
   // Should be false
   ```

2. **Audio track received:**
   ```
   ✅ [WebRTC] ━━━ Remote track received: audio
   ```

3. **Local audio track added:**
   ```javascript
   const audioTracks = localStream.getAudioTracks();
   console.log('Local audio tracks:', audioTracks.length);
   // Should be 1
   ```

4. **Browser audio not muted:**
   - Check browser tab audio icon
   - Check system volume
   - Check "Site settings" for microphone permission

---

### Issue 5: Connection Timeout

**Symptoms:**
```
[UI] ⏱️ Connection timeout - state: checking
```

**This means:** 30 seconds passed without connection.

**Common Causes:**
1. **Other peer left/crashed** - Check if both browsers still open
2. **Network blocking ICE** - Firewall/NAT restrictions
3. **Signaling not working** - Messages not reaching other peer

**Diagnostic:**
Check both browsers' consoles to see where the process stopped.

---

## Testing Checklist

### Pre-Test
- [ ] Two authenticated Supabase accounts
- [ ] Two separate browser windows (regular + incognito)
- [ ] DevTools console open in both browsers
- [ ] Server running on localhost:8000

### Test Flow
1. **Browser A:**
   - [ ] Sign in
   - [ ] Click "Start Matching"
   - [ ] See "Searching..."

2. **Browser B:**
   - [ ] Sign in (different account)
   - [ ] Click "Start Matching"
   - [ ] Should match immediately

3. **Both Browsers:**
   - [ ] See "Match found! Connecting..."
   - [ ] Console shows offer/answer exchange
   - [ ] Console shows ICE candidates exchanged
   - [ ] ICE state reaches "connected"
   - [ ] Connection state reaches "connected"
   - [ ] Remote video appears
   - [ ] Audio works
   - [ ] UI shows "Connected"

### Success Logs
Both browsers should show:
```
✅ [WebRTC] ✅ PEER CONNECTION ESTABLISHED
✅ [WebRTC] ✓ Remote video playing
✅ [UI] ✅ Showing connected UI
```

---

## Quick Diagnostic Commands

### Check Signaling Messages (Browser Console)
```javascript
const { data } = await window.supabaseClient
    .from('signaling')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20);
console.table(data);
```

### Check Connection State (Browser Console)
```javascript
// If webrtcManager exists
console.log('Connection state:', webrtcManager.peerConnection?.connectionState);
console.log('ICE state:', webrtcManager.peerConnection?.iceConnectionState);
console.log('Signaling state:', webrtcManager.peerConnection?.signalingState);
```

### Check Local/Remote Streams
```javascript
console.log('Local stream tracks:', webrtcManager.localStream?.getTracks());
console.log('Remote video srcObject:', document.getElementById('remoteVideo').srcObject);
```

---

## Root Cause Checklist

Work through this list to find the issue:

1. **Matching works?**
   - [ ] Both users receive match
   - [ ] Both have correct remote user ID

2. **Signaling subscription works?**
   - [ ] Both show "Signaling subscription status: SUBSCRIBED"
   - [ ] Check Supabase Realtime enabled

3. **Offer sent and received?**
   - [ ] Initiator creates offer
   - [ ] Responder receives offer
   - [ ] Check signaling table has offer row

4. **Answer sent and received?**
   - [ ] Responder creates answer
   - [ ] Initiator receives answer
   - [ ] Check signaling table has answer row

5. **ICE candidates exchanged?**
   - [ ] Both generate local candidates
   - [ ] Both receive remote candidates
   - [ ] Check signaling table has ice_candidate rows

6. **Connection establishes?**
   - [ ] ICE state reaches "connected"
   - [ ] Connection state reaches "connected"
   - [ ] If not, may need TURN servers

7. **Tracks received?**
   - [ ] ontrack fires for video
   - [ ] ontrack fires for audio
   - [ ] Remote stream assigned to video element

8. **Video plays?**
   - [ ] Video element has correct attributes
   - [ ] Autoplay not blocked
   - [ ] Video visible on page

---

## Network Requirements

### Ports Used by WebRTC
- **UDP 3478** - STUN
- **UDP 49152-65535** - ICE candidates
- **TCP 443** - Fallback

### Firewall Rules
Both peers need:
- Outbound UDP allowed
- Inbound UDP allowed (for ICE)
- Or TURN server relay (bypasses firewall)

### Browser Permissions
- Camera access
- Microphone access
- Autoplay allowed (or user interaction)

---

**Use this guide to diagnose where the WebRTC connection is failing.**
