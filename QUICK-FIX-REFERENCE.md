# Quick Fix Reference

## What's Wrong?
Client JavaScript tries to update BOTH users' sessions from one browser → RLS blocks it → 403/42501 errors.

## The Fix (3 Steps)

### 1. Run SQL (5 minutes)
```bash
# In Supabase SQL Editor:
1. Open supabase/rls-and-matching-rpc.sql
2. Run entire file
3. Wait for "✅ RLS policies and secure matching RPC created successfully"
```

### 2. Verify (1 minute)
```bash
# In Supabase SQL Editor:
1. Open supabase/verify-rls.sql
2. Run entire file
3. Check for "🎉 All verification checks passed!"
```

### 3. Test (5 minutes)
```bash
# Browser A: Sign in → Start Matching
# Browser B: Sign in (different account) → Start Matching
# Expected: Match succeeds, video connects, no errors
```

## Expected Console Logs

### Browser A (Responder)
```
[Matching] ✓ User is now searching
[Matching] ✓ Match found with: <uuid-B>
[WebRTC] RESPONDER: Received offer
[WebRTC] ✓ Answer sent
[WebRTC] ✅ PEER CONNECTION ESTABLISHED
```

### Browser B (Initiator)
```
[Matching] ✓ Match created via RPC
[Matching] Room ID: room-...
[WebRTC] INITIATOR: Creating offer...
[WebRTC] ✓ Offer sent
[WebRTC] ✅ PEER CONNECTION ESTABLISHED
```

## Success Checklist
- [ ] No 42501 errors
- [ ] No 403 Forbidden
- [ ] No 409 Conflict
- [ ] Both users matched
- [ ] Video streams visible
- [ ] Online count shows number (not `--`)

## If Something Goes Wrong

### Check SQL migration ran:
```sql
SELECT proname FROM pg_proc WHERE proname = 'create_match';
-- Should return: create_match
```

### Check RLS enabled:
```sql
SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'active_sessions';
-- Should return: active_sessions | t
```

### Emergency rollback:
```sql
-- TEMPORARY - for debugging only
ALTER TABLE active_sessions DISABLE ROW LEVEL SECURITY;
```

## Files Changed
- ✅ `js/matching-fixed.js` (already updated)
- 🆕 `supabase/rls-and-matching-rpc.sql` (run this)
- 🆕 `supabase/verify-rls.sql` (verify with this)

## What Changed in Code
```javascript
// OLD (tried to update both users - RLS violation)
await client.from('active_sessions').update(...).eq('user_id', userB);

// NEW (calls secure RPC that handles both)
await client.rpc('create_match', { candidate_user_id: userB });
```

## Full Documentation
- Technical details: `RLS-FIX-SUMMARY.md`
- Step-by-step: `MIGRATION-GUIDE.md`

