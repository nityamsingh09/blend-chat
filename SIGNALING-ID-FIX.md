# WebRTC Signaling ID Fix - Sender/Receiver Reversal

## Problem Identified

The WebRTC signaling was using `this.userId` and `this.remoteUserId` from the constructor parameters, but these values were not guaranteed to match the authenticated user's actual ID.

**Root Cause**: The RLS policy requires:
```sql
sender_id = auth.uid() AND sender_id <> receiver_id
```

But the code was trusting constructor parameters instead of always getting the authenticated user ID directly from `auth.getUser()`.

**Example of the problem**:
- Authenticated user: `d6e18151-0d67-4254-8480-d46efc7cb0c1`
- Partner user: `8092e753-7b87-4ba3-ab0b-21098c3f6e20`
- Bug: Code was sending `sender_id = 8092e753...` (the partner!) instead of the authenticated user

---

## The Fix

### Key Principle
**NEVER trust constructor parameters or variables for sender_id. ALWAYS get the authenticated user ID directly from `supabase.auth.getUser()` at the time of sending.**

### Changes Made

#### 1. `sendSignal()` Method (js/webrtc.js)

**Before**: Trusted `this.userId` from constructor
```javascript
const signalPayload = {
    sender_id: this.userId,  // ❌ Wrong - could be partner's ID
    receiver_id: this.remoteUserId,
    ...
};
```

**After**: Always get authenticated user ID
```javascript
// Get authenticated user ID directly
const { data: { user } } = await client.auth.getUser();
const authenticatedUserId = user.id;

// Verify receiver is different
if (authenticatedUserId === this.remoteUserId) {
    throw new Error('Cannot send signal to yourself');
}

const signalPayload = {
    sender_id: authenticatedUserId,  // ✅ Correct - always authenticated user
    receiver_id: this.remoteUserId,
    ...
};
```

**Additional improvements**:
- Returns `{ success, data/error }` instead of void
- Detailed logging showing authenticated ID vs constructor IDs
- Explicit check that sender ≠ receiver
- Better error messages for RLS violations

#### 2. `subscribeToSignaling()` Method (js/webrtc.js)

**Before**: Used `this.userId` for subscription filter
```javascript
filter: `receiver_id=eq.${this.userId}`  // ❌ Could be wrong
```

**After**: Gets authenticated user ID and uses that
```javascript
const { data: { user } } = await client.auth.getUser();
const authenticatedUserId = user.id;

filter: `receiver_id=eq.${authenticatedUserId}`  // ✅ Always correct
```

**Additional improvements**:
- Now async to get authenticated ID first
- Logs both authenticated ID and constructor IDs for verification
- Verifies received signals are actually for this user

#### 3. Error Handling in Signal Sending

**createOffer()**:
```javascript
const result = await this.sendSignal('offer', { ... });
if (!result.success) {
    throw new Error('Failed to send offer: ' + result.error.message);
}
```

**handleOffer()** (sending answer):
```javascript
const result = await this.sendSignal('answer', { ... });
if (!result.success) {
    throw new Error('Failed to send answer: ' + result.error.message);
}
```

**onicecandidate**:
```javascript
const result = await this.sendSignal('ice_candidate', { ... });
if (!result.success) {
    console.error('Failed to send ICE candidate:', result.error);
    // Don't throw - ICE can be retried
}
```

#### 4. Updated `initialize()` Method

Made it await `subscribeToSignaling()` since it's now async:
```javascript
await this.subscribeToSignaling();
```

---

## Expected Console Logs After Fix

### When Sending Signal (Both Browsers)

```
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] 📤 Preparing to send signal: offer
[WebRTC] Authenticated user ID (auth.uid()): d6e18151-0d67-4254-8480-d46efc7cb0c1
[WebRTC] this.userId (from constructor): d6e18151-0d67-4254-8480-d46efc7cb0c1
[WebRTC] this.remoteUserId (partner): 8092e753-7b87-4ba3-ab0b-21098c3f6e20
[WebRTC] Using as sender_id: d6e18151-0d67-4254-8480-d46efc7cb0c1
[WebRTC] Using as receiver_id: 8092e753-7b87-4ba3-ab0b-21098c3f6e20
[WebRTC] Signal payload:
[WebRTC]   sender_id: d6e18151-0d67-4254-8480-d46efc7cb0c1
[WebRTC]   receiver_id: 8092e753-7b87-4ba3-ab0b-21098c3f6e20
[WebRTC]   signal_type: offer
[WebRTC] ✅ Signal sent successfully: offer
[WebRTC] Signal ID: ...
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### When Subscribing (Both Browsers)

```
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] Setting up signaling subscription
[WebRTC] Authenticated user ID: d6e18151-0d67-4254-8480-d46efc7cb0c1
[WebRTC] this.userId (from constructor): d6e18151-0d67-4254-8480-d46efc7cb0c1
[WebRTC] this.remoteUserId (partner): 8092e753-7b87-4ba3-ab0b-21098c3f6e20
[WebRTC] Role: INITIATOR
[WebRTC] Subscribing to signals where receiver_id = d6e18151-0d67-4254-8480-d46efc7cb0c1
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### When Receiving Signal

```
[WebRTC] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[WebRTC] 📥 Signal received: answer
[WebRTC] Signal ID: ...
[WebRTC] From (sender_id): 8092e753-7b87-4ba3-ab0b-21098c3f6e20
[WebRTC] To (receiver_id): d6e18151-0d67-4254-8480-d46efc7cb0c1
[WebRTC] My ID: d6e18151-0d67-4254-8480-d46efc7cb0c1
[WebRTC] Expected sender (partner): 8092e753-7b87-4ba3-ab0b-21098c3f6e20
[WebRTC] ✓ Signal is for me and from correct peer, processing...
[WebRTC] Processing ANSWER
```

---

## Verification Steps

### 1. Check No RLS Errors

Browser console should show:
- ✅ `Signal sent successfully` for every offer/answer/ICE
- ✅ No 403 Forbidden errors
- ✅ No 42501 RLS policy violation errors

### 2. Verify IDs Match

For BOTH browsers, check that:
```
Authenticated user ID: <their-actual-id>
Using as sender_id: <same-id>
Using as receiver_id: <partner-id>
```

The authenticated ID and sender_id MUST always match.

### 3. Verify Signals Are Received

Browser A sends offer → Browser B logs:
```
📥 Signal received: offer
From (sender_id): <browser-A-id>
To (receiver_id): <browser-B-id>
✓ Signal is for me and from correct peer
```

### 4. Verify Connection Establishes

Both browsers should show:
```
[WebRTC] ✅ ICE CONNECTION READY
[WebRTC] ✅ PEER CONNECTION ESTABLISHED
[UI] ✅ Showing connected UI
```

---

## Testing Protocol

### Setup
- Two different browsers (or incognito + regular)
- Two different authenticated accounts
- Both have completed profiles

### Test Steps

1. **Browser A**: Sign in, go to video-chat, click Start
2. **Browser B**: Sign in, go to video-chat, click Start
3. **Both match** within 1-2 seconds
4. **Check Browser A console**:
   - Look for "📤 Preparing to send signal: offer"
   - Verify `Authenticated user ID` = `Using as sender_id`
   - Verify `Using as receiver_id` = Browser B's ID
   - Should see "✅ Signal sent successfully: offer"
5. **Check Browser B console**:
   - Look for "📥 Signal received: offer"
   - Verify `From (sender_id)` = Browser A's ID
   - Verify `To (receiver_id)` = Browser B's ID
   - Should see "✓ Signal is for me and from correct peer"
   - Should see "📤 Preparing to send signal: answer"
   - Should see "✅ Signal sent successfully: answer"
6. **Check Browser A console**:
   - Should see "📥 Signal received: answer"
7. **Both browsers**:
   - Should see ICE candidates being exchanged
   - Should see "✅ ICE CONNECTION READY"
   - Should see "✅ PEER CONNECTION ESTABLISHED"
   - Should see remote video appear
   - Overlay should disappear, controls should appear

### Expected Timeline

- 0s: Both click Start
- 1-2s: Match found
- 2-3s: Offer sent and received
- 3-4s: Answer sent and received
- 4-10s: ICE candidates exchanged
- 10-15s: Connection established, videos appear

### Success Criteria

✅ No 403/42501 errors in console  
✅ All signals show sender_id = authenticated user ID  
✅ All signals show receiver_id = partner ID  
✅ Offer reaches responder  
✅ Answer reaches initiator  
✅ ICE candidates exchanged  
✅ Connection state becomes 'connected'  
✅ Both users see/hear each other  

---

## If Still Getting RLS Errors

### Check 1: Verify authenticated user ID

Browser console:
```javascript
const { data } = await window.supabaseClient.auth.getUser();
console.log('Authenticated user:', data.user?.id);
```

### Check 2: Verify profile exists

Supabase SQL Editor:
```sql
SELECT * FROM profiles WHERE id = auth.uid();
```

Expected: 1 row with your profile

### Check 3: Verify RLS policy

Supabase SQL Editor:
```sql
SELECT policyname, with_check 
FROM pg_policies 
WHERE tablename = 'signaling' AND cmd = 'INSERT';
```

Expected policy:
```sql
WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = sender_id)
```

Or if including the sender ≠ receiver check:
```sql
WITH CHECK (auth.uid() = sender_id AND sender_id <> receiver_id)
```

### Check 4: Test INSERT manually

Supabase SQL Editor:
```sql
-- Check auth
SELECT auth.uid();

-- Try inserting
INSERT INTO signaling (sender_id, receiver_id, signal_type, signal_data)
VALUES (
    auth.uid(),
    '<PARTNER_USER_ID>',
    'offer',
    '{"test": true}'::jsonb
)
RETURNING *;
```

---

## Files Changed

| File | Changes |
|------|---------|
| `js/webrtc.js` | ✅ Fixed `sendSignal()` to always use `auth.getUser()` |
| | ✅ Fixed `subscribeToSignaling()` to use authenticated ID |
| | ✅ Added error handling for signal sending failures |
| | ✅ Made `subscribeToSignaling()` async |
| | ✅ Updated `initialize()` to await subscription |
| | ✅ Enhanced logging throughout |

---

## Key Takeaway

**The golden rule**: 
```
sender_id = await client.auth.getUser().then(r => r.data.user.id)
```

NEVER use a variable, constructor parameter, or any other source for sender_id. Always get it fresh from Supabase Auth at send time.

This ensures the sender_id always matches auth.uid() which is what the RLS policy checks.
