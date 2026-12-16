-- =============================================================================
-- FINAL CORRECTED MIGRATION - FIX DEPENDENCY ORDER
-- =============================================================================
-- This version drops policies BEFORE dropping functions to avoid dependency errors
-- =============================================================================

BEGIN;

-- =============================================================================
-- STEP 1: DROP ALL POLICIES THAT DEPEND ON is_admin() FIRST
-- =============================================================================

-- Drop all policies on profiles table
DROP POLICY IF EXISTS "users_select_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "users_select_active_profiles" ON public.profiles;
DROP POLICY IF EXISTS "users_insert_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "users_update_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "admins_select_all_profiles" ON public.profiles;
DROP POLICY IF EXISTS "admins_update_any_profile" ON public.profiles;
DROP POLICY IF EXISTS "admins_insert_profiles" ON public.profiles;

-- Drop old policy names (if they exist)
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view active profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can insert profiles" ON public.profiles;

-- Drop all policies on admin_roles table
DROP POLICY IF EXISTS "super_admins_select_admin_roles" ON public.admin_roles;
DROP POLICY IF EXISTS "super_admins_insert_admin_roles" ON public.admin_roles;
DROP POLICY IF EXISTS "super_admins_delete_admin_roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Super admins can view admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Super admins can create admin roles" ON public.admin_roles;

-- Drop policies on other tables that might use is_admin()
DROP POLICY IF EXISTS "Admins can view all reports" ON public.reports;
DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;
DROP POLICY IF EXISTS "Admins can view all bans" ON public.bans;
DROP POLICY IF EXISTS "Admins can create bans" ON public.bans;
DROP POLICY IF EXISTS "Admins can update bans" ON public.bans;
DROP POLICY IF EXISTS "Admins can update system settings" ON public.system_settings;

-- =============================================================================
-- STEP 2: NOW SAFELY DROP AND RECREATE FUNCTIONS
-- =============================================================================

DROP FUNCTION IF EXISTS public.can_user_match(UUID);
DROP FUNCTION IF EXISTS public.is_blocked(UUID, UUID);
DROP FUNCTION IF EXISTS public.is_admin(UUID);
DROP FUNCTION IF EXISTS public.is_admin();

-- Create is_admin function with SECURITY DEFINER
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
    
    SELECT EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE user_id = target_user_id
    ) INTO is_admin_user;
    
    RETURN COALESCE(is_admin_user, FALSE);
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO anon;

-- Recreate is_blocked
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

-- Recreate can_user_match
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
-- STEP 3: FIX PROFILES TABLE SCHEMA
-- =============================================================================

ALTER TABLE public.profiles ALTER COLUMN name DROP NOT NULL;
ALTER TABLE public.profiles ALTER COLUMN date_of_birth DROP NOT NULL;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS age_check;
ALTER TABLE public.profiles 
    ADD CONSTRAINT age_check 
    CHECK (date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE - INTERVAL '18 years');

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_gender_check;
ALTER TABLE public.profiles 
    ADD CONSTRAINT profiles_gender_check 
    CHECK (gender IS NULL OR gender IN ('male', 'female'));

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profile_complete_check;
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
-- STEP 4: FIX TRIGGER FUNCTION
-- =============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO public.profiles (
        id, name, gender, date_of_birth, is_profile_complete,
        account_status, created_at, updated_at
    )
    VALUES (
        NEW.id, NULL, NULL, NULL, FALSE,
        'active', NOW(), NOW()
    )
    ON CONFLICT (id) DO NOTHING;
    
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW 
    EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- STEP 5: RECREATE RLS POLICIES ON PROFILES
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_select_own_profile"
    ON public.profiles FOR SELECT TO authenticated
    USING (auth.uid() = id);

CREATE POLICY "users_select_active_profiles"
    ON public.profiles FOR SELECT TO authenticated
    USING (account_status = 'active' AND is_profile_complete = TRUE AND id != auth.uid());

CREATE POLICY "users_insert_own_profile"
    ON public.profiles FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = id);

CREATE POLICY "users_update_own_profile"
    ON public.profiles FOR UPDATE TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

CREATE POLICY "admins_select_all_profiles"
    ON public.profiles FOR SELECT TO authenticated
    USING (public.is_admin(auth.uid()));

CREATE POLICY "admins_update_any_profile"
    ON public.profiles FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "admins_insert_profiles"
    ON public.profiles FOR INSERT TO authenticated
    WITH CHECK (public.is_admin(auth.uid()));

-- =============================================================================
-- STEP 6: RECREATE RLS POLICIES ON ADMIN_ROLES
-- =============================================================================

ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "super_admins_select_admin_roles"
    ON public.admin_roles FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles ar
            WHERE ar.user_id = auth.uid() AND ar.role = 'super_admin'
        )
    );

CREATE POLICY "super_admins_insert_admin_roles"
    ON public.admin_roles FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_roles ar
            WHERE ar.user_id = auth.uid() AND ar.role = 'super_admin'
        )
    );

CREATE POLICY "super_admins_delete_admin_roles"
    ON public.admin_roles FOR DELETE TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles ar
            WHERE ar.user_id = auth.uid() AND ar.role = 'super_admin'
        )
    );

-- =============================================================================
-- STEP 7: RECREATE POLICIES ON OTHER TABLES
-- =============================================================================

-- Reports table policies
CREATE POLICY "Admins can view all reports"
    ON public.reports FOR SELECT TO authenticated
    USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can update reports"
    ON public.reports FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid()));

-- Bans table policies
CREATE POLICY "Admins can view all bans"
    ON public.bans FOR SELECT TO authenticated
    USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can create bans"
    ON public.bans FOR INSERT TO authenticated
    WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "Admins can update bans"
    ON public.bans FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid()));

-- System settings policies
CREATE POLICY "Admins can update system settings"
    ON public.system_settings FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid()));

-- =============================================================================
-- STEP 8: FIX OTHER SECURITY DEFINER FUNCTIONS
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
    FROM public.system_settings WHERE key = 'report_threshold';
    
    SELECT COUNT(DISTINCT reporter_id) INTO report_count
    FROM public.reports
    WHERE reported_user_id = NEW.reported_user_id AND status = 'pending';
    
    IF report_count >= threshold THEN
        UPDATE public.profiles
        SET account_status = 'suspended',
            suspension_count = suspension_count + 1,
            updated_at = NOW()
        WHERE id = NEW.reported_user_id AND account_status = 'active';
        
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
    SET is_searching = FALSE, matched_with = NULL, session_state = 'idle'
    WHERE last_heartbeat < NOW() - INTERVAL '2 minutes';
END;
$$;

COMMIT;

-- =============================================================================
-- VERIFICATION QUERIES - Run these after success
-- =============================================================================
-- SELECT routine_name FROM information_schema.routines WHERE routine_name = 'is_admin';
-- SELECT COUNT(*) FROM pg_policies WHERE tablename = 'profiles';
-- SELECT column_name, is_nullable FROM information_schema.columns WHERE table_name = 'profiles' AND column_name IN ('name', 'date_of_birth');
-- SELECT is_admin();
