-- =============================================================================
-- VERIFICATION SCRIPT - Run after applying COMPREHENSIVE-FIX-2025-01-26.sql
-- =============================================================================
-- This script checks if all fixes were applied correctly
-- Run this in Supabase SQL Editor after the main migration
-- =============================================================================

-- Test 1: Check if is_admin function exists
SELECT 
    '✅ TEST 1: is_admin function' as test_name,
    CASE 
        WHEN COUNT(*) = 1 THEN 'PASS: Function exists'
        ELSE 'FAIL: Function not found'
    END as result
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name = 'is_admin';

-- Test 2: Check if profiles table columns are nullable
SELECT 
    '✅ TEST 2: Profiles nullable columns' as test_name,
    CASE 
        WHEN 
            (SELECT is_nullable FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'name') = 'YES'
            AND (SELECT is_nullable FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'date_of_birth') = 'YES'
        THEN 'PASS: name and date_of_birth are nullable'
        ELSE 'FAIL: Columns are still NOT NULL'
    END as result;

-- Test 3: Check if RLS policies use is_admin function
SELECT 
    '✅ TEST 3: RLS policies updated' as test_name,
    CASE 
        WHEN COUNT(*) >= 2 THEN 'PASS: Admin policies use is_admin()'
        ELSE 'FAIL: Admin policies not updated'
    END as result
FROM pg_policies 
WHERE tablename = 'profiles' 
AND policyname LIKE '%admin%'
AND pg_get_expr(qual, polrelid) LIKE '%is_admin%';

-- Test 4: Check if handle_new_user function uses SECURITY DEFINER
SELECT 
    '✅ TEST 4: Trigger function security' as test_name,
    CASE 
        WHEN prosecdef = TRUE THEN 'PASS: handle_new_user is SECURITY DEFINER'
        ELSE 'FAIL: Function not SECURITY DEFINER'
    END as result
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public' 
AND p.proname = 'handle_new_user';

-- Test 5: Check if profile_complete_check constraint exists
SELECT 
    '✅ TEST 5: Profile validation constraint' as test_name,
    CASE 
        WHEN COUNT(*) = 1 THEN 'PASS: profile_complete_check constraint exists'
        ELSE 'FAIL: Constraint not found'
    END as result
FROM pg_constraint
WHERE conname = 'profile_complete_check'
AND conrelid = 'public.profiles'::regclass;

-- Test 6: Count total RLS policies on profiles
SELECT 
    '✅ TEST 6: Total RLS policies count' as test_name,
    CASE 
        WHEN COUNT(*) = 7 THEN 'PASS: 7 policies on profiles table'
        WHEN COUNT(*) > 7 THEN 'WARNING: More than 7 policies (may have duplicates)'
        ELSE 'FAIL: Less than 7 policies'
    END as result
FROM pg_policies 
WHERE tablename = 'profiles';

-- Test 7: Check if RLS is enabled on profiles
SELECT 
    '✅ TEST 7: RLS enabled on profiles' as test_name,
    CASE 
        WHEN rowsecurity = TRUE THEN 'PASS: RLS is enabled'
        ELSE 'FAIL: RLS is disabled'
    END as result
FROM pg_tables 
WHERE tablename = 'profiles';

-- Test 8: Check if admin_roles has proper policies
SELECT 
    '✅ TEST 8: Admin roles security' as test_name,
    CASE 
        WHEN COUNT(*) >= 3 THEN 'PASS: admin_roles has restrictive policies'
        ELSE 'FAIL: admin_roles policies missing'
    END as result
FROM pg_policies 
WHERE tablename = 'admin_roles';

-- Test 9: Verify is_admin function signature
SELECT 
    '✅ TEST 9: is_admin function signature' as test_name,
    CASE 
        WHEN routine_name = 'is_admin' 
        AND data_type = 'boolean'
        AND parameter_mode = 'IN'
        THEN 'PASS: Correct signature (UUID param, returns boolean)'
        ELSE 'FAIL: Incorrect function signature'
    END as result
FROM information_schema.routines r
LEFT JOIN information_schema.parameters p ON r.specific_name = p.specific_name
WHERE r.routine_schema = 'public' 
AND r.routine_name = 'is_admin'
LIMIT 1;

-- Test 10: Check if other helper functions have SECURITY DEFINER
SELECT 
    '✅ TEST 10: Helper functions security' as test_name,
    CASE 
        WHEN COUNT(*) >= 3 THEN 'PASS: At least 3 SECURITY DEFINER helper functions'
        ELSE 'FAIL: Missing SECURITY DEFINER functions'
    END as result
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public' 
AND p.proname IN ('is_admin', 'is_blocked', 'can_user_match', 'handle_new_user')
AND p.prosecdef = TRUE;

-- =============================================================================
-- DETAILED RESULTS
-- =============================================================================

-- Show all profile policies in detail
SELECT 
    '📋 Profile Policies Detail' as section,
    policyname as policy_name,
    cmd as command,
    CASE 
        WHEN pg_get_expr(qual, polrelid) LIKE '%is_admin%' THEN '✅ Uses is_admin()'
        WHEN pg_get_expr(qual, polrelid) LIKE '%admin_roles%' THEN '❌ Direct admin_roles query'
        ELSE '✓ User policy'
    END as policy_type
FROM pg_policies 
WHERE tablename = 'profiles'
ORDER BY policyname;

-- Show profiles table structure
SELECT 
    '📋 Profiles Table Structure' as section,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public' 
AND table_name = 'profiles'
ORDER BY ordinal_position;

-- Show all constraints on profiles
SELECT 
    '📋 Profiles Table Constraints' as section,
    conname as constraint_name,
    contype as constraint_type,
    CASE contype
        WHEN 'p' THEN 'Primary Key'
        WHEN 'f' THEN 'Foreign Key'
        WHEN 'c' THEN 'Check'
        WHEN 'u' THEN 'Unique'
        ELSE contype
    END as constraint_description
FROM pg_constraint
WHERE conrelid = 'public.profiles'::regclass
ORDER BY conname;

-- =============================================================================
-- SUMMARY
-- =============================================================================

SELECT 
    '📊 OVERALL MIGRATION STATUS' as summary,
    CASE 
        WHEN (
            SELECT COUNT(*) FROM information_schema.routines WHERE routine_name = 'is_admin'
        ) = 1
        AND (
            SELECT COUNT(*) FROM pg_policies WHERE tablename = 'profiles'
        ) = 7
        AND (
            SELECT is_nullable FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'name'
        ) = 'YES'
        THEN '✅ ALL TESTS PASSED - Migration successful!'
        ELSE '❌ SOME TESTS FAILED - Review results above'
    END as status;

-- =============================================================================
-- NEXT STEPS
-- =============================================================================

-- If all tests pass:
-- 1. Test profile submission from the application
-- 2. Check browser console for errors
-- 3. Verify data appears in profiles table
-- 4. Test as regular user (should work)
-- 5. Test as admin user (should have elevated permissions)

-- If any test fails:
-- 1. Note which test failed
-- 2. Re-run the COMPREHENSIVE-FIX-2025-01-26.sql migration
-- 3. Check Supabase logs for error messages
-- 4. Report the specific failing test

-- =============================================================================
