-- =============================================================================
-- STEP 1: INVESTIGATE ACTUAL DATABASE STATE
-- =============================================================================
-- Run this first to understand the current state

-- Check actual profiles table structure
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'profiles'
ORDER BY ordinal_position;

-- Check actual constraints on profiles table
SELECT 
    conname as constraint_name,
    contype as constraint_type,
    pg_get_constraintdef(oid) as constraint_definition
FROM pg_constraint
WHERE conrelid = 'public.profiles'::regclass
ORDER BY conname;

-- Check actual data in profiles table
SELECT 
    id,
    name,
    gender,
    date_of_birth,
    is_profile_complete,
    account_status,
    created_at,
    updated_at
FROM public.profiles
ORDER BY created_at DESC;

-- Check if handle_new_user function exists
SELECT 
    p.proname as function_name,
    pg_get_functiondef(p.oid) as function_definition
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname = 'handle_new_user';

-- Check if trigger exists
SELECT 
    trigger_name,
    event_manipulation,
    event_object_table,
    action_statement
FROM information_schema.triggers
WHERE trigger_schema = 'public'
  OR event_object_table = 'users';

-- Check RLS policies on profiles
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd as command,
    qual as using_expression,
    with_check as with_check_expression
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

-- Check if RLS is enabled
SELECT 
    schemaname,
    tablename,
    rowsecurity
FROM pg_tables
WHERE tablename = 'profiles';

-- =============================================================================
-- RESULTS INTERPRETATION:
-- - If name/gender/date_of_birth are NULLABLE and currently NULL, that's OK
-- - The trigger might be creating rows with NULL instead of empty strings
-- - Need to check if UPDATE operation is allowed by RLS
-- - Need to verify constraints are not blocking valid data
-- =============================================================================
