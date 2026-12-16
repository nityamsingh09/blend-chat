# Test Matching RPC Fix

## Problem Diagnosed

**Error**: `You are not available for matching`

**Root Cause**: Race condition between `startSearching()` upsert and `create_match()` RPC call.

**Flow**:
1. User B calls `startSearching()` → upserts session to `is_searching: true, session_state: 'searching'`
2. User B immediately calls `findMatch()` → finds User A
3. User B calls `createMatch()` RPC
4. RPC locks and reads User B's session **before the upsert is fully committed/visible**
5. RPC sees stale state: `is_searching: false` or `session_state: 'idle'`
6. RPC returns: "You are not available for matching"

## Fixes Applied

### 1. `matching-fixed.js` - Verify session before RPC
- Changed `startSearching()` upsert to SELECT the updated row (`.select().single()`)
- Added validation that `is_searching === true` and `session_state === 'searching'`
- Added double-check by re-reading session after upsert
- Added detailed logging of session state before RPC call
- Enhanced RPC error logging to show full response

### 2. `fix-create-match-rpc.sql` - Better diagnostics
- Updated RPC error messages to include actual session values
- Changed "You are not searching" to "You are not available for matching (is_searching=X, state=Y)"
- Added exception handler that includes SQLERRM
- Split is_searching and session_state checks with individual error messages

## Setup Instructions

### Step 1: Update Database Function

Run in Supabase SQL Editor:
```sql
-- File: supabase/fix-create-match-rpc.sql
```

This replaces `create_match()` with a version that shows diagnostic info in error messages.

### Step 2: Clear Any Stale Sessions

Run in Supabase SQL Editor:
```sql
-- Reset all sessions to idle
UPDATE active_sessions
SET is_searching = false,
    matched_with = NULL,
    session_state = 'idle',
    last_heartbeat = NOW();

-- Verify
SELECT user_id, is_searching, session_state, matched_with 
FROM active_sessions;
```

### Step 3: Verify Realtime is Enabled

Run in Supabase SQL Editor:
```sql
-- File: supabase/enable-realtime.sql
SELECT * FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime' 
  AND tablename = 'active_sessions';
```

Expected: 1 row returned. If not:
```sql
ALTER PUBLICATION supabase_realtime ADD TABLE active_sessions;
```

### Step 4: Refresh Browser Applications

Hard refresh (Cmd+Shift+R / Ctrl+Shift+F5) both browser windows to load the updated `matching-fixed.js`.

## Testing Protocol

### Test 1: Sequential Matching (Most Common)

**Setup**: Two browsers, two different accounts (User A, User B)

1. **Browser A** (User A):
   - Navigate to `/video-chat.html`
   - Click "Start"
   - **Expected**: "Searching for someone to chat with..."
   - **Console**: 
     ```
     [Matching] Starting search for user: <userA-id>
     [Matching] ✓ User is now searching: {is_searching: true, session_state: 'searching', matched_with: null}
     [Matching] ✓ Session verified as searching
     [Matching] Looking for match for user: <userA-id>
     [Matching] Found candidates: 0
     [Matching] No immediate match, waiting...
     [Matching] Subscribing to updates for user: <userA-id>
     ```

2. **Browser B** (User B):
   - Navigate to `/video-chat.html`
   - Click "Start"
   - **Expected**: Both browsers show "Match found! Connecting..." within 1-2 seconds
   - **Console** (Browser B):
     ```
     [Matching] Starting search for user: <userB-id>
     [Matching] ✓ User is now searching: {is_searching: true, session_state: 'searching', matched_with: null}
     [Matching] ✓ Session verified as searching
     [Matching] Looking for match for user: <userB-id>
     [Matching] Found candidates: 1
     [Matching] Creating match: <userB-id> <-> <userA-id>
     [Matching] Caller session before RPC: {is_searching: true, session_state: 'searching', matched_with: null}
     [Matching] RPC response: {data: {success: true, room_id: '...', partner_id: '<userA-id>', error_message: null}, error: null}
     [Matching] ✓ Match created via RPC
     [UI] Match found!
     ```
   - **Console** (Browser A):
     ```
     [Matching] 🔔 Realtime update received: {matched_with: '<userB-id>', session_state: 'matched', ...}
       OR
     [Matching] 🔄 Polling own session state...
     [Matching] 🎯 Match detected via polling!
     [Matching] ✓ Match found with: <userB-id>
     [UI] Match found!
     ```

**Success Criteria**:
✅ No "You are not available for matching" error
✅ Both users see "Match found! Connecting..." 
✅ RPC returns `success: true`
✅ Console shows session was verified before RPC call

---

### Test 2: Simultaneous Start (Race Condition Test)

**Setup**: Two browsers, coordinate clicking

1. **Both browsers**: Navigate to `/video-chat.html`
2. **Click "Start" in both browsers within 1 second of each other**

**Expected Outcomes**:
- **Case A**: One creates match, other is immediately matched
  - Both see "Match found! Connecting..."
  - One console shows RPC call, other shows Realtime/polling detection
  
- **Case B**: Both try to create match (race condition)
  - One RPC succeeds, other returns "You are already matched"
  - Both eventually show "Match found! Connecting..."
  - Realtime/polling sync ensures both detect the match

**Success Criteria**:
✅ Both users end up matched with each other
✅ No permanent "Searching..." state
✅ Errors are only transient ("already matched" is acceptable)

---

## Debugging Failed Matches

### If you still see "You are not available for matching"

1. **Check browser console immediately after error**:
   - Look for `[Matching] Caller session before RPC:` log
   - What are the values of `is_searching`, `session_state`, `matched_with`?

2. **Check Supabase Dashboard → Database → active_sessions**:
   ```sql
   SELECT user_id, is_searching, session_state, matched_with, last_heartbeat
   FROM active_sessions
   ORDER BY last_heartbeat DESC
   LIMIT 10;
   ```
   - Are both users showing `is_searching: true, session_state: 'searching'`?

3. **Check RPC response in console**:
   - Look for `[Matching] RPC response:` log
   - If `error` is not null, what is `error.message`?
   - If `data.success` is false, what is `data.error_message`?
   - **The new error message will include actual values**: 
     `"You are not available for matching (is_searching=false, state=idle)"`

4. **Run diagnostic query**:
   ```sql
   -- Replace <userId> with the actual user ID from console logs
   SELECT 
       s.user_id,
       s.is_searching,
       s.session_state,
       s.matched_with,
       s.last_heartbeat,
       p.account_status,
       p.is_profile_complete
   FROM active_sessions s
   JOIN profiles p ON s.user_id = p.id
   WHERE s.user_id = '<userId>';
   ```

### Common Issues and Solutions

| Symptom | Cause | Solution |
|---------|-------|----------|
| `is_searching: false` before RPC | Upsert didn't commit | Already fixed with `.select()` and verification |
| `session_state: 'idle'` before RPC | Stale session | Already fixed with verification |
| `matched_with` not null before RPC | Previous match not cleared | Reset: `UPDATE active_sessions SET matched_with = NULL WHERE user_id = '...'` |
| `account_status: 'suspended'` | User is banned | Check bans table |
| RPC error "not authenticated" | Auth token expired | Sign out and sign back in |
| Candidate found but RPC never called | Loop continues after first failure | Check candidate eligibility logs |

---

## Expected Console Logs (Complete Flow)

### User A (Searching First)
```
[Matching] Starting search for user: a1b2c3d4-...
[Matching] ✓ User is now searching: {is_searching: true, session_state: "searching", matched_with: null}
[Matching] ✓ Session verified as searching
[Matching] Looking for match for user: a1b2c3d4-...
[Matching] Found candidates: 0
[Matching] No immediate match, waiting...
[Matching] Subscribing to updates for user: a1b2c3d4-...
[Matching] Subscription status: SUBSCRIBED
[Matching] 🔄 Polling own session state...
[Matching] 🔄 Polling own session state...
[Matching] 🔔 Realtime update received: {user_id: "a1b2c3d4-...", is_searching: false, matched_with: "e5f6g7h8-...", session_state: "matched", ...}
[Matching] ✓ Match found with: e5f6g7h8-...
[UI] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[UI] Match found!
[UI] Current user ID: a1b2c3d4-...
[UI] Match user_id: e5f6g7h8-...
[UI] Role: INITIATOR (or RESPONDER)
[UI] Initiating WebRTC connection...
```

### User B (Searching Second, Triggers Match)
```
[Matching] Starting search for user: e5f6g7h8-...
[Matching] ✓ User is now searching: {is_searching: true, session_state: "searching", matched_with: null}
[Matching] ✓ Session verified as searching
[Matching] Looking for match for user: e5f6g7h8-...
[Matching] Found candidates: 1
[Matching] Creating match: e5f6g7h8-... <-> a1b2c3d4-...
[Matching] Caller session before RPC: {is_searching: true, session_state: "searching", matched_with: null}
[Matching] RPC response: {data: {success: true, room_id: "room-...", partner_id: "a1b2c3d4-...", error_message: null}, error: null}
[Matching] ✓ Match created via RPC
[Matching] Room ID: room-a1b2c3d4-...-e5f6g7h8-...-1738123456
[Matching] Partner ID: a1b2c3d4-...
[Matching] ✓ Immediate match found: a1b2c3d4-...
[UI] Match found!
[UI] Role: RESPONDER (or INITIATOR)
```

---

## Rollback Plan

If the fix causes issues, run:

```sql
-- Restore original create_match from rls-and-matching-rpc.sql
-- (Copy the original function from that file and run it)
```

And revert `matching-fixed.js` changes by removing the session verification code.

---

## Summary of Changes

### Database (SQL)
- `supabase/fix-create-match-rpc.sql`: Enhanced error messages with diagnostic values

### Client (JS)
- `matching-fixed.js`:
  - `startSearching()`: Added `.select().single()` to upsert, verify session state, re-read for confirmation
  - `createMatch()`: Added session state logging before RPC, enhanced error logging

### Expected Result
Both users successfully match with detailed diagnostic logs showing:
1. Session was verified as `is_searching: true, session_state: 'searching'` before RPC
2. RPC receives correct session state
3. RPC returns `success: true`
4. Both users detect match via Realtime or polling
5. WebRTC connection initiates

**The fix ensures the session is committed and verified before the RPC reads it.**
