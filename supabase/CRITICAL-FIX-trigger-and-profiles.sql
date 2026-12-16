-- CRITICAL FIX: Profile Trigger and RLS Issues
-- This fixes the "permission denied" errors and profile saving issues

-- =============================================================================
-- STEP 1: Drop the broken trigger that creates invalid profiles
-- =============================================================================

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- The old trigger was inserting invalid data:
-- - name = '' (violates NOT NULL semantic)
-- - gender = '' (violates CHECK constraint)  
-- - date_of_birth = CURRENT_DATE (violates 18+ age check)
--
-- Solution: Don't auto-create profiles. Let users create them during profile completion.
-- This is cleaner and avoids constraint violations.

-- =============================================================================
-- STEP 2: Clean up any existing invalid profiles
-- =============================================================================

-- Delete profiles that have invalid empty data
-- BE CAREFUL: This only targets obviously invalid auto-created profiles
DELETE FROM public.profiles 
WHERE name = '' 
  AND is_profile_complete = false
  AND date_of_birth = CURRENT_DATE;

-- Check for any remaining invalid profiles
SELECT 
    id,
    name,
    gender,
    date_of_birth,
    is_profile_complete,
    account_status,
    created_at
FROM public.profiles
WHERE is_profile_complete = false
ORDER BY created_at DESC
LIMIT 10;

-- =============================================================================
-- STEP 3: Verify RLS Policies are correct
-- =============================================================================

-- Check existing policies on profiles table
SELECT 
    policyname,
    cmd as command,
    qual as using_expression,
    with_check as with_check_expression
FROM pg_policies
WHERE schemaname = 'public' 
  AND tablename = 'profiles'
ORDER BY policyname;

-- Should see 7 policies:
-- 1. "Users can view own profile" (SELECT)
-- 2. "Users can view active profiles" (SELECT)
-- 3. "Users can insert own profile" (INSERT)
-- 4. "Users can update own profile" (UPDATE)
-- 5. "Admins can view all profiles" (SELECT)
-- 6. "Admins can update profiles" (UPDATE)
-- 7. "Admins can insert profiles" (INSERT)

-- =============================================================================
-- STEP 4: Verify table constraints
-- =============================================================================

-- Check the age constraint is working
SELECT 
    conname as constraint_name,
    pg_get_constraintdef(oid) as constraint_definition
FROM pg_constraint
WHERE conrelid = 'public.profiles'::regclass
  AND contype = 'c'  -- CHECK constraints
ORDER BY conname;

-- =============================================================================
-- STEP 5: Test profile creation (run this AFTER logging in)
-- =============================================================================

-- After running this script, test by creating a profile:
-- This will be done via the web form, but you can test manually:

-- Get your user ID first:
-- SELECT auth.uid();

-- Then try to insert your profile (replace YOUR_USER_ID):
/*
INSERT INTO public.profiles (id, name, gender, date_of_birth, is_profile_complete)
VALUES (
    auth.uid(), 
    'Test User', 
    'male', 
    '1990-01-01', 
    true
);
*/

-- Or use UPSERT (safer):
/*
INSERT INTO public.profiles (id, name, gender, date_of_birth, is_profile_complete, updated_at)
VALUES (
    auth.uid(), 
    'Test User', 
    'male', 
    '1990-01-01', 
    true,
    NOW()
)
ON CONFLICT (id) 
DO UPDATE SET
    name = EXCLUDED.name,
    gender = EXCLUDED.gender,
    date_of_birth = EXCLUDED.date_of_birth,
    is_profile_complete = EXCLUDED.is_profile_complete,
    updated_at = EXCLUDED.updated_at;
*/

-- =============================================================================
-- VERIFICATION QUERIES
-- =============================================================================

-- After running this script, verify:

-- 1. Check no invalid profiles remain
SELECT COUNT(*) as invalid_profiles
FROM public.profiles
WHERE (name = '' OR name IS NULL)
   OR (gender = '' OR gender IS NULL)
   OR date_of_birth >= CURRENT_DATE;

-- Should return 0

-- 2. Check RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
  AND tablename = 'profiles';

-- Should show rowsecurity = true

-- 3. Check all policies exist
SELECT COUNT(*) as policy_count
FROM pg_policies
WHERE schemaname = 'public' 
  AND tablename = 'profiles';

-- Should return 7

-- =============================================================================
-- NOTES
-- =============================================================================

-- After running this script:
-- 1. New signups will NOT auto-create a profile row
-- 2. Profile will be created when user completes profile.html form
-- 3. The UPSERT in profile.js will handle both INSERT and UPDATE
-- 4. No more constraint violations
-- 5. No more "permission denied" errors from invalid data

-- The form submission will now work because:
-- - If profile doesn't exist: INSERT creates it with valid data
-- - If profile exists: UPDATE modifies it
-- - No invalid intermediate state

-- =============================================================================
-- END OF SCRIPT
-- =============================================================================

-- After running, test the complete flow:
-- 1. Sign up a new user
-- 2. Go to profile.html
-- 3. Fill in name, gender, DOB (18+)
-- 4. Click "Continue to Verification"
-- 5. Should save successfully and redirect to verification.html
