-- Test Signaling INSERT Operation
-- Use this to diagnose why signaling inserts are failing with 403/42501

-- ============================================================================
-- STEP 1: Check Current Auth Context
-- ============================================================================
-- This shows what auth.uid() returns in the current session
SELECT 
    auth.uid() AS current_auth_uid,
    auth.role() AS current_auth_role,
    CASE 
        WHEN auth.uid() IS NULL THEN '❌ NOT AUTHENTICATED'
        ELSE '✅ AUTHENTICATED'
    END AS auth_status;

-- ============================================================================
-- STEP 2: Check if Your Profile Exists
-- ============================================================================
-- Replace <YOUR_USER_ID> with your actual user ID from browser console
-- SELECT * FROM profiles WHERE id = '<YOUR_USER_ID>';

-- Or check current user's profile
SELECT 
    id,
    name,
    account_status,
    is_profile_complete
FROM profiles
WHERE id = auth.uid();

-- Expected: 1 row with your profile
-- If 0 rows: Profile doesn't exist for auth user - create it

-- ============================================================================
-- STEP 3: Check RLS Status
-- ============================================================================
SELECT 
    tablename,
    rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename = 'signaling';

-- Expected: rls_enabled = true

-- ============================================================================
-- STEP 4: Check INSERT Policy
-- ============================================================================
SELECT 
    policyname,
    cmd,
    with_check
FROM pg_policies
WHERE tablename = 'signaling'
  AND cmd = 'INSERT';

-- Expected: Policy with with_check containing "auth.uid() = sender_id"

-- ============================================================================
-- STEP 5: Test INSERT (Safe - will rollback)
-- ============================================================================
-- This tests if the current user can insert a signal
-- Replace UUIDs with actual user IDs from your test

/*
BEGIN;

-- Attempt insert
INSERT INTO signaling (sender_id, receiver_id, signal_type, signal_data)
VALUES (
    auth.uid(),  -- Use current authenticated user
    '<RECEIVER_USER_ID>',  -- Replace with actual receiver ID
    'offer',
    '{"test": true}'::jsonb
)
RETURNING 
    id,
    sender_id,
    receiver_id,
    signal_type,
    created_at;

-- If you see a row: INSERT succeeded ✅
-- If error 42501: RLS policy is blocking ❌

ROLLBACK;  -- Don't actually insert test data
*/

-- ============================================================================
-- STEP 6: Diagnose Policy Failure
-- ============================================================================
-- If INSERT fails, check these:

-- 6a. Is auth.uid() returning a value?
SELECT 
    auth.uid() AS auth_uid,
    CASE 
        WHEN auth.uid() IS NULL THEN 'FAIL: Not authenticated'
        ELSE 'PASS: Authenticated as ' || auth.uid()::text
    END AS diagnosis;

-- 6b. Does sender_id match auth.uid()?
/*
-- In your failed INSERT, check if sender_id equals auth.uid()
SELECT 
    '<YOUR_SENDER_ID>'::uuid AS provided_sender_id,
    auth.uid() AS current_auth_uid,
    '<YOUR_SENDER_ID>'::uuid = auth.uid() AS ids_match;
*/

-- 6c. Check if policy allows the operation
-- This simulates the policy check
/*
SELECT 
    CASE 
        WHEN auth.uid() IS NOT NULL AND auth.uid() = '<YOUR_SENDER_ID>'::uuid 
        THEN '✅ PASS: Policy would allow this insert'
        WHEN auth.uid() IS NULL 
        THEN '❌ FAIL: Not authenticated'
        WHEN auth.uid() != '<YOUR_SENDER_ID>'::uuid 
        THEN '❌ FAIL: sender_id (' || '<YOUR_SENDER_ID>' || ') does not match auth.uid() (' || auth.uid()::text || ')'
        ELSE '❌ FAIL: Unknown reason'
    END AS policy_check;
*/

-- ============================================================================
-- STEP 7: Common Issues and Solutions
-- ============================================================================

-- Issue 1: auth.uid() returns NULL
-- Solution: User is not authenticated. Check:
--   - Supabase client initialization
--   - Auth token is valid (not expired)
--   - User is signed in (check supabaseClient.auth.getUser())

-- Issue 2: sender_id doesn't match auth.uid()
-- Solution: Wrong user ID is being passed. Check:
--   - currentUser.id comes from auth.getUser()
--   - WebRTCManager receives correct currentUser.id
--   - No UUID transformation happening

-- Issue 3: Policy doesn't exist
-- Solution: Run fix-signaling-rls.sql to create policies

-- Issue 4: Profile doesn't exist for auth user
-- Solution: Create profile:
--   INSERT INTO profiles (id, name, gender, date_of_birth, is_profile_complete)
--   VALUES (auth.uid(), 'Test User', 'male', '1990-01-01', true);

-- ============================================================================
-- STEP 8: Enable Detailed Logging (Supabase Dashboard)
-- ============================================================================
-- Go to: Supabase Dashboard → Logs → Database Logs
-- Filter for: "policy" or "42501"
-- Look for: Detailed RLS policy evaluation logs

DO $$ 
BEGIN 
    RAISE NOTICE '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
    RAISE NOTICE 'Signaling INSERT Diagnostic Script';
    RAISE NOTICE '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
    RAISE NOTICE '';
    RAISE NOTICE 'Run each SELECT query above to diagnose the issue';
    RAISE NOTICE '';
    RAISE NOTICE 'Most common issue: sender_id in JavaScript does not match auth.uid()';
    RAISE NOTICE 'Solution: Ensure currentUser.id comes from supabaseClient.auth.getUser()';
    RAISE NOTICE '';
    RAISE NOTICE 'Second most common: Policy does not exist or is incorrect';
    RAISE NOTICE 'Solution: Run fix-signaling-rls.sql';
    RAISE NOTICE '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
END $$;
