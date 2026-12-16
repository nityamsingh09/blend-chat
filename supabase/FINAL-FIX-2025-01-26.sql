-- =============================================================================
-- FINAL CORRECTED MIGRATION FOR STRANGER CONNECT - January 26, 2025
-- =============================================================================
-- FIXES ALL SYNTAX ERRORS AND PERMISSION ISSUES
-- This version has been checked for PostgreSQL syntax correctness
-- =============================================================================
-- IMPORTANT: Run this in Supabase SQL Editor
-- Expected result: "Success. No rows returned. COMMIT"
-- =============================================================================

BEGIN;

-- =============================================================================
-- PART 1: SAFELY DROP AND RECREATE HELPER FUNCTIONS
-- =============================================================================

-- Drop functions in correct order (check dependencies first)
-- Use IF EXISTS to make this idempotent
DROP FUNCTION IF EXISTS public.can_user_match(UUID);
DROP FUNCTION IF EXISTS public.is_blocked(UUID, UUID);
DROP FUNCTION IF EXISTS public.is_admin(UUID);
DROP FUNCTION IF EXISTS public.is_admin();

-- Create is_admin function with SECURITY DEFINER
-- This solves the "permission denied for admin_roles" error
CREATE FUNCTION public.is_admin(check_user_id UUID DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    target_user_id UUID;
    is_admin_user BOOLEAN;
BEGIN
    target_user_id := COALESCE(check_user_id, auth.uid());
    
    IF target_user_id IS NULL THEN
        RETURN FALSE;
    END IF;
    
    -- This bypasses RLS because function is SECURITY DEFINER
    SELECT EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE user_id = target_user_id
    ) INTO is_admin_user;
    
    RETURN COALESCE(is_admin_user, FALSE);
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO anon;

COMMENT ON FUNCTION public.is_admin(UUID) IS 
'Securely checks admin status without exposing admin_roles table';

-- Recreate is_blocked with proper signature
CREATE FUNCTION public.is_blocked(user_a UUID, user_b UUID)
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

-- Recreate can_user_match with proper signature
CREATE FUNCTION public.can_user_match(check_user_id UUID)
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
    SELECT account_status, is_profile_complete
    INTO user_status, profile_complete
    FROM public.profiles
    WHERE id = check_user_id;
    
    IF user_status IS NULL OR user_status != 'active' OR profile_complete != TRUE THEN
        RETURN FALSE;
    END IF;
    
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
-- PART 2: FIX PROFILES TABLE SCHEMA (CORRECTED SYNTAX)
-- =============================================================================

-- Make name nullable
ALTER TABLE public.profiles 
    ALTER COLUMN name DROP NOT NULL;

-- Make date_of_birth nullable
ALTER TABLE public.profiles 
    ALTER COLUMN date_of_birth DROP NOT NULL;

-- Drop age_check constraint (CORRECT SYNTAX)
ALTER TABLE public.profiles 
    DROP CONSTRAINT IF EXISTS age_check;

-- Add age_check constraint that allows NULL
ALTER TABLE public.profiles 
    ADD CONSTRAINT age_check 
    CHECK (date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE - INTERVAL '18 years');

-- Drop gender constraint
ALTER TABLE public.profiles 
    DROP CONSTRAINT IF EXISTS profiles_gender_check;

-- Add gender constraint that allows NULL
ALTER TABLE public.profiles 
    ADD CONSTRAINT profiles_gender_check 
    CHECK (gender IS NULL OR gender IN ('male', 'female'));

-- Drop profile_complete_check if exists
ALTER TABLE public.profiles 
    DROP CONSTRAINT IF EXISTS profile_complete_check;

-- Add constraint ensuring complete profiles have all required fields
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
-- PART 3: FIX TRIGGER FUNCTION
-- =============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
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
        NULL,
        NULL,
        NULL,
        FALSE,
        'active',
        NOW(),
        NOW()
    )
    ON CONFLICT (id) DO NOTHING;
    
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
-- PART 4: FIX RLS POLICIES ON PROFILES
-- =============================================================================

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view active profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can insert profiles" ON public.profiles;
DROP POLICY IF EXISTS "users_select_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "users_select_active_profiles" ON public.profiles;
DROP POLICY IF EXISTS "users_insert_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "users_update_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "admins_select_all_profiles" ON public.profiles;
DROP POLICY IF EXISTS "admins_update_any_profile" ON public.profiles;
DROP POLICY IF EXISTS "admins_insert_profiles" ON public.profiles;

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Create new policies with correct names
CREATE POLICY "users_select_own_profile"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

CREATE POLICY "users_select_active_profiles"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (
        account_status = 'active' 
        AND is_profile_complete = TRUE
        AND id != auth.uid()
    );

CREATE POLICY "users_insert_own_profile"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

CREATE POLICY "users_update_own_profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

CREATE POLICY "admins_select_all_profiles"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (public.is_admin(auth.uid()));

CREATE POLICY "admins_update_any_profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "admins_insert_profiles"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin(auth.uid()));

-- =============================================================================
-- PART 5: FIX RLS POLICIES ON ADMIN_ROLES
-- =============================================================================

DROP POLICY IF EXISTS "Super admins can view admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Super admins can create admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "super_admins_select_admin_roles" ON public.admin_roles;
DROP POLICY IF EXISTS "super_admins_insert_admin_roles" ON public.admin_roles;
DROP POLICY IF EXISTS "super_admins_delete_admin_roles" ON public.admin_roles;

ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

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
    SELECT (value::text)::integer INTO threshold
    FROM public.system_settings
    WHERE key = 'report_threshold';
    
    SELECT COUNT(DISTINCT reporter_id) INTO report_count
    FROM public.reports
    WHERE reported_user_id = NEW.reported_user_id
    AND status = 'pending';
    
    IF report_count >= threshold THEN
        UPDATE public.profiles
        SET account_status = 'suspended',
            suspension_count = suspension_count + 1,
            updated_at = NOW()
        WHERE id = NEW.reported_user_id
        AND account_status = 'active';
        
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
-- PART 7: VERIFICATION VIEW
-- =============================================================================

CREATE OR REPLACE VIEW public.policy_test_view AS
SELECT 
    'RLS on profiles' as test_name,
    (SELECT COUNT(*) FROM pg_policies WHERE tablename = 'profiles') as policy_count,
    (SELECT rowsecurity FROM pg_tables WHERE tablename = 'profiles') as rls_enabled;

GRANT SELECT ON public.policy_test_view TO authenticated;

COMMIT;

-- =============================================================================
-- VERIFICATION QUERIES - Run these after migration succeeds
-- =============================================================================
-- 
-- 1. Check function exists:
--    SELECT routine_name FROM information_schema.routines WHERE routine_name = 'is_admin';
--    Expected: 1 row
--
-- 2. Check policies count:
--    SELECT COUNT(*) FROM pg_policies WHERE tablename = 'profiles';
--    Expected: 7
--
-- 3. Check if columns are nullable:
--    SELECT column_name, is_nullable FROM information_schema.columns 
--    WHERE table_name = 'profiles' AND column_name IN ('name', 'date_of_birth');
--    Expected: Both show 'YES'
--
-- 4. Test is_admin function:
--    SELECT is_admin();
--    Expected: false (for regular users)
--
-- =============================================================================
