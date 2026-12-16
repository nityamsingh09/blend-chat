# Quick Start - Fix "You are not available for matching" Error

## Problem
Console error: `[Matching] Match creation failed: You are not available for matching`

## Solution
Session update wasn't committed before RPC call. Fixed with verification.

---

## Deploy the Fix (3 Steps)

### Step 1: Update Database Function (30 seconds)

1. Open **Supabase Dashboard** → SQL Editor
2. Copy and run: `supabase/fix-create-match-rpc.sql`
3. Wait for "✅ create_match() function updated" message

### Step 2: Reset Sessions (10 seconds)

In Supabase SQL Editor, run:
```sql
UPDATE active_sessions
SET is_searching = false,
    matched_with = NULL,
    session_state = 'idle';
```

### Step 3: Verify Realtime (10 seconds)

In Supabase SQL Editor, run:
```sql
SELECT * FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime' 
  AND tablename = 'active_sessions';
```

If no rows returned, run:
```sql
ALTER PUBLICATION supabase_realtime ADD TABLE active_sessions;
```

---

## Test (2 minutes)

1. **Browser A**: Sign in as User A
2. **Browser A**: Go to `/video-chat.html`, click "Start"
3. **Browser B**: Sign in as User B (different account)
4. **Browser B**: Go to `/video-chat.html`, click "Start"

**Expected**: Both show "Match found! Connecting..." within 1-2 seconds ✅

---

## Verify Fix in Console

Open browser console (F12) and check for:

**Before (broken)**:
```
[Matching] Caller session before RPC: {is_searching: false, session_state: "idle", ...}
[Matching] Match creation failed: You are not available for matching
```

**After (fixed)**:
```
[Matching] ✓ Session verified as searching
[Matching] Caller session before RPC: {is_searching: true, session_state: "searching", matched_with: null}
[Matching] RPC response: {data: {success: true, ...}, error: null}
[Matching] ✓ Match created via RPC
```

---

## Still Not Working?

### Check 1: Is the new RPC deployed?

Error message should include values now:
- **Old**: "You are not available for matching"
- **New**: "You are not available for matching (is_searching=false, state=idle)"

If still old message, re-run `fix-create-match-rpc.sql`.

### Check 2: Is the client code updated?

Hard refresh browsers: **Cmd+Shift+R** (Mac) or **Ctrl+Shift+F5** (Windows)

Then check console for:
```
[Matching] ✓ User is now searching: {is_searching: true, session_state: "searching", ...}
[Matching] ✓ Session verified as searching
```

If missing, the new `matching-fixed.js` isn't loaded.

### Check 3: Database state

In Supabase SQL Editor:
```sql
SELECT user_id, is_searching, session_state, matched_with
FROM active_sessions
ORDER BY last_heartbeat DESC
LIMIT 5;
```

Before clicking Start, all should be `is_searching: false, session_state: 'idle'`.

---

## What Changed?

**Client (`js/matching-fixed.js`)**:
- `startSearching()` now waits for session update with `.select().single()`
- Verifies `is_searching === true` and `session_state === 'searching'`
- Re-reads session to ensure it's committed (handles read replica lag)
- Logs session state before calling RPC

**Database (`supabase/fix-create-match-rpc.sql`)**:
- Error messages now include actual session values for debugging

**Result**: RPC now always sees correct session state.

---

## Files to Review

- **`FIX-SUMMARY.md`**: Complete technical details
- **`TEST-MATCHING-FIX.md`**: Full testing protocol with expected logs
- **`supabase/diagnose-matching.sql`**: Diagnostic queries
- **`supabase/reset-and-verify.sql`**: Reset and verify database state

---

## Success

When both users successfully match:
- ✅ Both see "Match found! Connecting..."
- ✅ Console shows verified session before RPC
- ✅ RPC returns `success: true`
- ✅ WebRTC connection initiates
- ✅ Users see/hear each other

**The fix guarantees session is committed before RPC validates it.**
