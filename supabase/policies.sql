-- Row Level Security Policies for Bliend Chat
-- Run this AFTER schema.sql

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE bans ENABLE ROW LEVEL SECURITY;
ALTER TABLE active_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE signaling ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PROFILES POLICIES
-- ============================================================================

-- Users can view their own profile
CREATE POLICY "Users can view own profile"
    ON profiles FOR SELECT
    USING (auth.uid() = id);

-- Users can view profiles of active users (for matching context)
CREATE POLICY "Users can view active profiles"
    ON profiles FOR SELECT
    USING (account_status = 'active' AND is_profile_complete = true);

-- Users can insert their own profile
CREATE POLICY "Users can insert own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- Admins can view all profiles
CREATE POLICY "Admins can view all profiles"
    ON profiles FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- Admins can update profiles (for moderation)
CREATE POLICY "Admins can update profiles"
    ON profiles FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- ============================================================================
-- REPORTS POLICIES
-- ============================================================================

-- Users can create reports
CREATE POLICY "Users can create reports"
    ON reports FOR INSERT
    WITH CHECK (
        auth.uid() = reporter_id
        AND reporter_id != reported_user_id
    );

-- Users can view their own submitted reports
CREATE POLICY "Users can view own reports"
    ON reports FOR SELECT
    USING (auth.uid() = reporter_id);

-- Admins can view all reports
CREATE POLICY "Admins can view all reports"
    ON reports FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- Admins can update reports (change status)
CREATE POLICY "Admins can update reports"
    ON reports FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- ============================================================================
-- BLOCKS POLICIES
-- ============================================================================

-- Users can create blocks
CREATE POLICY "Users can create blocks"
    ON blocks FOR INSERT
    WITH CHECK (
        auth.uid() = blocker_id
        AND blocker_id != blocked_user_id
    );

-- Users can view their own blocks
CREATE POLICY "Users can view own blocks"
    ON blocks FOR SELECT
    USING (auth.uid() = blocker_id);

-- Users can delete their own blocks (unblock)
CREATE POLICY "Users can delete own blocks"
    ON blocks FOR DELETE
    USING (auth.uid() = blocker_id);

-- ============================================================================
-- BANS POLICIES
-- ============================================================================

-- Users can view their own bans
CREATE POLICY "Users can view own bans"
    ON bans FOR SELECT
    USING (auth.uid() = user_id);

-- Admins can view all bans
CREATE POLICY "Admins can view all bans"
    ON bans FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- Admins can create bans
CREATE POLICY "Admins can create bans"
    ON bans FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- Admins can update bans
CREATE POLICY "Admins can update bans"
    ON bans FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- ============================================================================
-- ACTIVE SESSIONS POLICIES
-- ============================================================================

-- Users can insert their own session
CREATE POLICY "Users can create own session"
    ON active_sessions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Users can view their own session
CREATE POLICY "Users can view own session"
    ON active_sessions FOR SELECT
    USING (auth.uid() = user_id);

-- Users can view sessions they're matched with
CREATE POLICY "Users can view matched session"
    ON active_sessions FOR SELECT
    USING (auth.uid() = matched_with);

-- Users can view searching sessions (for matching)
CREATE POLICY "Users can view searching sessions"
    ON active_sessions FOR SELECT
    USING (is_searching = true AND session_state = 'searching');

-- Users can update their own session
CREATE POLICY "Users can update own session"
    ON active_sessions FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Users can delete their own session
CREATE POLICY "Users can delete own session"
    ON active_sessions FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================================================
-- SIGNALING POLICIES
-- ============================================================================

-- Users can send signals
CREATE POLICY "Users can send signals"
    ON signaling FOR INSERT
    WITH CHECK (auth.uid() = sender_id);

-- Users can view signals sent to them
CREATE POLICY "Users can view received signals"
    ON signaling FOR SELECT
    USING (auth.uid() = receiver_id);

-- Users can update signals sent to them (mark as read)
CREATE POLICY "Users can mark signals as read"
    ON signaling FOR UPDATE
    USING (auth.uid() = receiver_id)
    WITH CHECK (auth.uid() = receiver_id);

-- Users can delete their sent or received signals
CREATE POLICY "Users can delete own signals"
    ON signaling FOR DELETE
    USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- ============================================================================
-- ADMIN ROLES POLICIES
-- ============================================================================

-- Only super admins can view admin roles
CREATE POLICY "Super admins can view admin roles"
    ON admin_roles FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid() AND role = 'super_admin'
        )
    );

-- Only super admins can create admin roles
CREATE POLICY "Super admins can create admin roles"
    ON admin_roles FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid() AND role = 'super_admin'
        )
    );

-- ============================================================================
-- SYSTEM SETTINGS POLICIES
-- ============================================================================

-- Everyone can view system settings
CREATE POLICY "Anyone can view system settings"
    ON system_settings FOR SELECT
    USING (true);

-- Only admins can update system settings
CREATE POLICY "Admins can update system settings"
    ON system_settings FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles
            WHERE user_id = auth.uid()
        )
    );

-- ============================================================================
-- HELPER FUNCTIONS FOR MATCHING
-- ============================================================================

-- Function to check if user is blocked
CREATE OR REPLACE FUNCTION is_blocked(user_a UUID, user_b UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM blocks
        WHERE (blocker_id = user_a AND blocked_user_id = user_b)
           OR (blocker_id = user_b AND blocked_user_id = user_a)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user can match (not banned, profile complete, etc.)
CREATE OR REPLACE FUNCTION can_user_match(user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    user_status TEXT;
    profile_complete BOOLEAN;
    active_ban BOOLEAN;
BEGIN
    -- Check profile status
    SELECT account_status, is_profile_complete
    INTO user_status, profile_complete
    FROM profiles
    WHERE id = user_id;
    
    IF user_status != 'active' OR profile_complete != true THEN
        RETURN false;
    END IF;
    
    -- Check for active bans
    SELECT EXISTS (
        SELECT 1 FROM bans
        WHERE bans.user_id = can_user_match.user_id
        AND status = 'active'
        AND (expires_at IS NULL OR expires_at > NOW())
    ) INTO active_ban;
    
    RETURN NOT active_ban;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
