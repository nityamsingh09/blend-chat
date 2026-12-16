-- =============================================================================
-- COMPLETE FIX FOR PROFILE SUBMISSION ISSUES
-- =============================================================================
-- This script fixes the NULL values in profiles and enables proper updating
-- Run this AFTER inspecting the database with INVESTIGATE-DATABASE.sql

-- =============================================================================
-- STEP 1: Make columns NULLABLE (they should allow NULL until profile complete)
-- =============================================================================

-- Current issue: Columns are NOT NULL but trigger can't insert valid data yet
-- Solution: Make them nullable, allow NULL until user completes profile

ALTER TABLE public.profiles 
    ALTER COLUMN name DROP NOT NULL;

ALTER TABLE public.profiles 
    ALTER COLUMN date_of_birth DROP NOT NULL;

-- gender can stay nullable (it already has CHECK constraint for valid values)

-- Note: We'll still validate these in the application before marking profile complete

-- =============================================================================
-- STEP 2: Drop and recreate the trigger properly
-- =============================================================================

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create new function that inserts NULL values (not empty strings)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    -- Insert a profile row with NULL values (valid placeholder)
    -- User will fill these in during profile completion
    INSERT INTO public.profiles (
        id,
        name,
        gender,
        date_of_birth,
        is_profile_complete,
        account_status,
        created_at,
        updated_at
    ) VALUES (
        NEW.id,
        NULL,  -- Will be filled by user
        NULL,  -- Will be filled by user
        NULL,  -- Will be filled by user
        false, -- Not complete yet
        'active',
        NOW(),
        NOW()
    );
    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    -- If insert fails, log but don't block signup
    RAISE WARNING 'Failed to create profile for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- STEP 3: Fix existing NULL records (don't delete, just ensure they're valid)
-- =============================================================================

-- Ensure all existing profiles have proper account_status
UPDATE public.profiles
SET account_status = 'active',
    updated_at = NOW()
WHERE account_status IS NULL;

-- Verify existing records
SELECT 
    id,
    name,
    gender,
    date_of_birth,
    is_profile_complete,
    account_status
FROM public.profiles
ORDER BY created_at DESC;

-- =============================================================================
-- STEP 4: Verify and fix RLS policies
-- =============================================================================

-- First, ensure RLS is enabled
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them (idempotent)
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view active profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can insert profiles" ON public.profiles;

-- Policy 1: Users can SELECT their own profile
CREATE POLICY "Users can view own profile"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

-- Policy 2: Users can SELECT profiles of active users (for matching)
CREATE POLICY "Users can view active profiles"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (
        account_status = 'active' 
        AND is_profile_complete = true
        AND id != auth.uid()
    );

-- Policy 3: Users can INSERT their own profile (needed for UPSERT)
CREATE POLICY "Users can insert own profile"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

-- Policy 4: Users can UPDATE their own profile
-- CRITICAL: This must allow updating ALL columns the user submits
CREATE POLICY "Users can update own profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- Policy 5: Admins can view all profiles
CREATE POLICY "Admins can view all profiles"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- Policy 6: Admins can update any profile
CREATE POLICY "Admins can update profiles"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- Policy 7: Admins can insert profiles
CREATE POLICY "Admins can insert profiles"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- =============================================================================
-- STEP 5: Modify age constraint to only apply when date_of_birth is set
-- =============================================================================

-- Drop the old age constraint
ALTER TABLE public.profiles 
    DROP CONSTRAINT IF EXISTS age_check;

-- Add new constraint that only validates when date_of_birth is NOT NULL
ALTER TABLE public.profiles 
    ADD CONSTRAINT age_check 
    CHECK (
        date_of_birth IS NULL 
        OR date_of_birth <= CURRENT_DATE - INTERVAL '18 years'
    );

-- =============================================================================
-- STEP 6: Add constraint to enforce data when profile is marked complete
-- =============================================================================

-- When is_profile_complete is true, name, gender, and DOB must be set
ALTER TABLE public.profiles 
    DROP CONSTRAINT IF EXISTS profile_complete_check;

ALTER TABLE public.profiles 
    ADD CONSTRAINT profile_complete_check 
    CHECK (
        (is_profile_complete = false)
        OR 
        (is_profile_complete = true AND name IS NOT NULL AND gender IS NOT NULL AND date_of_birth IS NOT NULL)
    );

-- =============================================================================
-- STEP 7: Verify the fixes
-- =============================================================================

-- Check column nullability
SELECT 
    column_name,
    is_nullable,
    data_type
FROM information_schema.columns
WHERE table_name = 'profiles'
  AND column_name IN ('name', 'gender', 'date_of_birth', 'is_profile_complete')
ORDER BY column_name;

-- Check constraints
SELECT 
    conname,
    pg_get_constraintdef(oid) as definition
FROM pg_constraint
WHERE conrelid = 'public.profiles'::regclass
  AND contype = 'c'
ORDER BY conname;

-- Check RLS policies
SELECT 
    policyname,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

-- Check existing profiles
SELECT 
    id,
    name,
    gender,
    date_of_birth,
    is_profile_complete,
    account_status,
    created_at
FROM public.profiles
ORDER BY created_at DESC;

-- =============================================================================
-- STEP 8: Test UPDATE operation (replace YOUR_USER_ID)
-- =============================================================================

-- After running this script, you can test manually:
-- Get your user ID:
-- SELECT auth.uid();

-- Then test update (uncomment and replace YOUR_USER_ID):
/*
UPDATE public.profiles
SET 
    name = 'Test User',
    gender = 'male',
    date_of_birth = '1990-01-01',
    is_profile_complete = true,
    updated_at = NOW()
WHERE id = auth.uid();
*/

-- Verify the update worked:
-- SELECT * FROM public.profiles WHERE id = auth.uid();

-- =============================================================================
-- SUMMARY OF CHANGES:
-- =============================================================================
-- 1. Made name and date_of_birth NULLABLE (allow NULL until profile complete)
-- 2. Fixed trigger to insert NULL instead of invalid values
-- 3. Updated RLS policies to allow UPDATE operations
-- 4. Modified age constraint to only check when date_of_birth is set
-- 5. Added constraint to ensure complete profiles have all required data
-- 6. Made script idempotent (can run multiple times safely)
-- =============================================================================

-- After running this, the profile form submission should work:
-- 1. User signs up → trigger creates profile with NULL values
-- 2. User fills form → JavaScript reads values
-- 3. JavaScript calls UPDATE → RLS allows it (auth.uid() = id)
-- 4. Database accepts values → constraints pass
-- 5. is_profile_complete set to true → profile_complete_check passes
-- 6. User redirected to verification page
-- =============================================================================
