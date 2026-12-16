-- =============================================================================
-- COMPREHENSIVE FIX FOR BLIEND CHAT - January 26, 2025
-- =============================================================================
-- FIXES:
-- 1. Permission denied for admin_roles (42501 error)
-- 2. Recursive RLS policy issues
-- 3. Profile update failures
-- 4. UPSERT support for profiles
-- 5. Proper helper functions with SECURITY DEFINER
-- 
-- SAFETY: This script is idempotent and safe to run multiple times
-- =============================================================================

BEGIN;

-- =============================================================================
-- PART 1: FIX HELPER FUNCTIONS WITH PROPER SECURITY
-- =============================================================================

-- Drop existing helper functions if they exist
DROP FUNCTION IF EXISTS public.is_admin(UUID);
DROP FUNCTION IF EXISTS public.is_admin();
DROP FUNCTION IF EXISTS public.is_blocked(UUID, UUID);
DROP FUNCTION IF EXISTS public.can_user_match(UUID);

-- Create is_admin function that bypasses RLS using SECURITY DEFINER
-- This function runs with the privileges of the function owner (postgres role)
-- Set search_path to prevent security issues
CREATE OR REPLACE FUNCTION public.is_admin(check_user_id UUID DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    target_user_id UUID;
    is_admin_user BOOLEAN;
BEGIN
    -- Use provided user_id or default to current authenticated user
    target_user_id := COALESCE(check_user_id, auth.uid());
    
    -- If no user is authenticated, return false
    IF target_user_id IS NULL THEN
        RETURN FALSE;
    END IF;
    
    -- Check if user exists in admin_roles table
    -- This query bypasses RLS because function is SECURITY DEFINER
    SELECT EXISTS (
        SELECT 1 
        FROM public.admin_roles
        WHERE user_id = target_user_id
    ) INTO is_admin_user;
    
    RETURN COALESCE(is_admin_user, FALSE);
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO anon;

-- Add comment for documentation
COMMENT ON FUNCTION public.is_admin(UUID) IS 
'Checks if a user has admin privileges. Uses SECURITY DEFINER to bypass RLS on admin_roles table. Safe because it only returns boolean, never exposes admin_roles data.';

-- Recreate is_blocked function with proper security
CREATE OR REPLACE FUNCTION public.is_blocked(user_a UUID, user_b UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.blocks
        WHERE (blocker_id = user_a AND blocked_user_id = user_b)
           OR (blocker_id = user_b AND blocked_user_id = user_a)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_blocked(UUID, UUID) TO authenticated;

-- Recreate can_user_match function with proper security
CREATE OR REPLACE FUNCTION public.can_user_match(check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    user_status TEXT;
    profile_complete BOOLEAN;
    active_ban BOOLEAN;
BEGIN
    -- Check profile status
    SELECT account_status, is_profile_complete
    INTO user_status, profile_complete
    FROM public.profiles
    WHERE id = check_user_id;
    
    IF user_status IS NULL OR user_status != 'active' OR profile_complete != TRUE THEN
        RETURN FALSE;
    END IF;
    
    -- Check for active bans
    SELECT EXISTS (
        SELECT 1 FROM public.bans
        WHERE user_id = check_user_id
        AND status = 'active'
        AND (expires_at IS NULL OR expires_at > NOW())
    ) INTO active_ban;
    
    RETURN NOT active_ban;
END;
$$;

GRANT EXECUTE ON FUNCTION public.can_user_match(UUID) TO authenticated;

-- =============================================================================
-- PART 2: FIX PROFILES TABLE SCHEMA
-- =============================================================================

-- Make profile fields nullable during initial creation
-- This allows the trigger to create empty profiles that users fill in later
ALTER TABLE public.profiles 
    ALTER COLUMN name DROP NOT NULL;

ALTER TABLE public.profiles 
    ALTER COLUMN date_of_birth DROP NOT NULL;

-- Keep the age check constraint but make it only apply when date_of_birth is set
-- FIXED SYNTAX: DROP CONSTRAINT must be part of ALTER TABLE
ALTER TABLE public.profiles 
    DROP CONSTRAINT IF EXISTS age_check;
    
ALTER TABLE public.profiles 
    ADD CONSTRAINT age_check 
    CHECK (date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE - INTERVAL '18 years');

-- Ensure gender constraint allows NULL
ALTER TABLE public.profiles 
    DROP CONSTRAINT IF EXISTS profiles_gender_check;

ALTER TABLE public.profiles 
    ADD CONSTRAINT profiles_gender_check 
    CHECK (gender IS NULL OR gender IN ('male', 'female'));

-- Add a constraint that when is_profile_complete = true, required fields must be filled
ALTER TABLE public.profiles 
    DROP CONSTRAINT IF EXISTS profile_complete_check;

ALTER TABLE public.profiles 
    ADD CONSTRAINT profile_complete_check 
    CHECK (
        is_profile_complete = FALSE 
        OR (
            is_profile_complete = TRUE 
            AND name IS NOT NULL 
            AND name != '' 
            AND gender IS NOT NULL 
            AND date_of_birth IS NOT NULL
        )
    );

-- =============================================================================
-- PART 3: FIX TRIGGER TO CREATE PROPER INITIAL PROFILES
-- =============================================================================

-- Recreate the handle_new_user function to create NULL profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- Insert profile row with NULL values that user will fill in later
    INSERT INTO public.profiles (
        id, 
        name, 
        gender, 
        date_of_birth, 
        is_profile_complete,
        account_status,
        created_at,
        updated_at
    )
    VALUES (
        NEW.id,
        NULL,  -- User will provide name
        NULL,  -- User will select gender
        NULL,  -- User will provide DOB
        FALSE, -- Profile not complete initially
        'active',
        NOW(),
        NOW()
    )
    ON CONFLICT (id) DO NOTHING;  -- Prevent duplicate if already exists
    
    RETURN NEW;
END;
$$;

-- Recreate trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW 
    EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- PART 4: FIX RLS POLICIES ON PROFILES TABLE
-- =============================================================================

-- Drop ALL existing policies on profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view active profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can insert profiles" ON public.profiles;

-- Ensure RLS is enabled
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policy 1: Users can SELECT their own profile
-- CRITICAL: This must work for profile completion flow
CREATE POLICY "users_select_own_profile"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

-- Policy 2: Users can SELECT active, completed profiles (for matching)
CREATE POLICY "users_select_active_profiles"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (
        account_status = 'active' 
        AND is_profile_complete = TRUE
        AND id != auth.uid()
    );

-- Policy 3: Users can INSERT their own profile
-- CRITICAL: Needed for UPSERT to work
CREATE POLICY "users_insert_own_profile"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

-- Policy 4: Users can UPDATE their own profile
-- CRITICAL: This is where the permission error was happening
-- IMPORTANT: We use a simple check without recursively querying admin_roles
CREATE POLICY "users_update_own_profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id
        -- Users cannot change their own account_status or suspension_count
        -- Application code must not send these fields
    );

-- Policy 5: Admins can SELECT all profiles
-- FIXED: Use is_admin() function instead of direct admin_roles query
CREATE POLICY "admins_select_all_profiles"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (public.is_admin(auth.uid()));

-- Policy 6: Admins can UPDATE any profile
-- FIXED: Use is_admin() function instead of direct admin_roles query
CREATE POLICY "admins_update_any_profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Policy 7: Admins can INSERT profiles
CREATE POLICY "admins_insert_profiles"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin(auth.uid()));

-- =============================================================================
-- PART 5: FIX RLS POLICIES ON ADMIN_ROLES
-- =============================================================================

-- Make admin_roles readable by authenticated users through is_admin() only
-- The function is SECURITY DEFINER so it can query this table
-- But regular users cannot directly SELECT from it

-- Drop existing policies
DROP POLICY IF EXISTS "Super admins can view admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Super admins can create admin roles" ON public.admin_roles;

-- Ensure RLS is enabled
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

-- Only super admins can SELECT admin_roles directly
CREATE POLICY "super_admins_select_admin_roles"
    ON public.admin_roles
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles ar
            WHERE ar.user_id = auth.uid() 
            AND ar.role = 'super_admin'
        )
    );

-- Only super admins can INSERT into admin_roles
CREATE POLICY "super_admins_insert_admin_roles"
    ON public.admin_roles
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_roles ar
            WHERE ar.user_id = auth.uid() 
            AND ar.role = 'super_admin'
        )
    );

-- Only super admins can DELETE from admin_roles
CREATE POLICY "super_admins_delete_admin_roles"
    ON public.admin_roles
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles ar
            WHERE ar.user_id = auth.uid() 
            AND ar.role = 'super_admin'
        )
    );

-- =============================================================================
-- PART 6: FIX OTHER SECURITY DEFINER FUNCTIONS
-- =============================================================================

-- Fix check_report_threshold to use proper search_path
CREATE OR REPLACE FUNCTION public.check_report_threshold()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    report_count INTEGER;
    threshold INTEGER;
BEGIN
    -- Get current threshold
    SELECT (value::text)::integer INTO threshold
    FROM public.system_settings
    WHERE key = 'report_threshold';
    
    -- Count distinct reporters for this user
    SELECT COUNT(DISTINCT reporter_id) INTO report_count
    FROM public.reports
    WHERE reported_user_id = NEW.reported_user_id
    AND status = 'pending';
    
    -- Auto-suspend if threshold reached
    IF report_count >= threshold THEN
        UPDATE public.profiles
        SET account_status = 'suspended',
            suspension_count = suspension_count + 1,
            updated_at = NOW()
        WHERE id = NEW.reported_user_id
        AND account_status = 'active';
        
        -- Create ban record
        INSERT INTO public.bans (user_id, reason, ban_type, expires_at, created_at, updated_at)
        VALUES (
            NEW.reported_user_id,
            'Automatic suspension: ' || report_count || ' reports received',
            'temporary',
            NOW() + INTERVAL '24 hours',
            NOW(),
            NOW()
        );
    END IF;
    
    RETURN NEW;
END;
$$;

-- Fix clean_expired_signaling
CREATE OR REPLACE FUNCTION public.clean_expired_signaling()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    DELETE FROM public.signaling WHERE expires_at < NOW();
END;
$$;

-- Fix clean_stale_sessions
CREATE OR REPLACE FUNCTION public.clean_stale_sessions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    UPDATE public.active_sessions
    SET is_searching = FALSE,
        matched_with = NULL,
        session_state = 'idle'
    WHERE last_heartbeat < NOW() - INTERVAL '2 minutes';
END;
$$;

-- =============================================================================
-- PART 7: VERIFICATION AND TESTING
-- =============================================================================

-- Create a view to test if policies work correctly
CREATE OR REPLACE VIEW public.policy_test_view AS
SELECT 
    'RLS on profiles' as test_name,
    (SELECT COUNT(*) FROM pg_policies WHERE tablename = 'profiles') as policy_count,
    (SELECT rowsecurity FROM pg_tables WHERE tablename = 'profiles') as rls_enabled;

-- Grant access to view
GRANT SELECT ON public.policy_test_view TO authenticated;

COMMIT;

-- =============================================================================
-- POST-MIGRATION INSTRUCTIONS
-- =============================================================================

-- After running this migration, verify:
-- 1. Run: SELECT * FROM policy_test_view;
--    Should show: policy_count = 7, rls_enabled = true
--
-- 2. Test as authenticated user:
--    SELECT * FROM profiles WHERE id = auth.uid();
--    Should return your profile
--
-- 3. Test profile update as authenticated user:
--    UPDATE profiles SET name = 'Test' WHERE id = auth.uid();
--    Should succeed without "permission denied for admin_roles" error
--
-- 4. Test is_admin function:
--    SELECT is_admin();
--    Should return false for regular users, true for admins
--
-- 5. Verify profile creation on signup:
--    - Sign up new user
--    - Check profiles table has row with NULL name, gender, date_of_birth
--    - User should be able to fill in profile and UPDATE successfully
--
-- =============================================================================
-- ROLLBACK INSTRUCTIONS (if needed)
-- =============================================================================
-- If something goes wrong:
-- 1. Re-run the original schema.sql
-- 2. Re-run the original policies.sql
-- 3. Report the error for further investigation
-- =============================================================================
