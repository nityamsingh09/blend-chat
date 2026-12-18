-- Test Community Statistics RPC Function
-- Run this in Supabase SQL Editor AFTER running add-community-stats-rpc.sql

-- ============================================================================
-- Test 1: Verify RPC function exists
-- ============================================================================

SELECT 
    proname AS function_name,
    pg_get_function_identity_arguments(oid) AS arguments,
    prokind AS kind,
    prosecdef AS security_definer
FROM pg_proc
WHERE proname = 'get_community_stats';

-- Expected: One row showing function exists with security_definer = true

-- ============================================================================
-- Test 2: Verify function permissions
-- ============================================================================

SELECT 
    routine_name,
    routine_type,
    security_type
FROM information_schema.routines
WHERE routine_name = 'get_community_stats'
  AND routine_schema = 'public';

-- Expected: One row showing DEFINER security type

-- ============================================================================
-- Test 3: Call RPC function (requires authenticated user)
-- ============================================================================

SELECT * FROM get_community_stats();

-- Expected: One row with 4 columns:
-- total_members | male_members | female_members | users_online
-- Should return valid integers (may be 0 if no users exist)

-- ============================================================================
-- Test 4: Verify statistics match raw counts
-- ============================================================================

-- Total members (expected)
SELECT 
    'Total Members (Expected)' AS metric,
    COUNT(*) AS count
FROM profiles 
WHERE is_profile_complete = true 
  AND account_status = 'active';

-- Male members (expected)
SELECT 
    'Male Members (Expected)' AS metric,
    COUNT(*) AS count
FROM profiles 
WHERE is_profile_complete = true 
  AND account_status = 'active' 
  AND gender = 'male';

-- Female members (expected)
SELECT 
    'Female Members (Expected)' AS metric,
    COUNT(*) AS count
FROM profiles 
WHERE is_profile_complete = true 
  AND account_status = 'active' 
  AND gender = 'female';

-- Online users (expected)
SELECT 
    'Users Online (Expected)' AS metric,
    COUNT(DISTINCT s.user_id) AS count
FROM active_sessions s
INNER JOIN profiles p ON s.user_id = p.id
WHERE s.last_heartbeat >= NOW() - INTERVAL '2 minutes'
  AND p.account_status = 'active'
  AND p.is_profile_complete = true;

-- Compare these counts with the RPC function output
-- They should match exactly

-- ============================================================================
-- Test 5: Verify index exists
-- ============================================================================

SELECT 
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE indexname = 'idx_profiles_stats';

-- Expected: One row showing index on profiles table

-- ============================================================================
-- Test 6: Test performance with EXPLAIN ANALYZE
-- ============================================================================

EXPLAIN ANALYZE SELECT * FROM get_community_stats();

-- Check execution time - should be < 100ms
-- Verify indexes are being used in the query plan

-- ============================================================================
-- Test 7: Sample data check
-- ============================================================================

-- Show sample profiles (no personal data)
SELECT 
    gender,
    is_profile_complete,
    account_status,
    COUNT(*) as count
FROM profiles
GROUP BY gender, is_profile_complete, account_status
ORDER BY gender, is_profile_complete, account_status;

-- Show active sessions count
SELECT 
    COUNT(*) as total_sessions,
    COUNT(*) FILTER (WHERE last_heartbeat >= NOW() - INTERVAL '2 minutes') as recent_sessions
FROM active_sessions;

-- ============================================================================
-- SUCCESS MESSAGE
-- ============================================================================

DO $$ 
BEGIN 
    RAISE NOTICE '✅ All tests completed';
    RAISE NOTICE '📊 Review results above to verify correctness';
    RAISE NOTICE '🔍 Compare RPC output with expected counts';
END $$;
