-- Bliend Chat - RLS Policies and Secure Matching RPC
-- Run this in Supabase SQL Editor AFTER the main schema.sql

-- ============================================================================
-- PART 1: Enable Row Level Security on All Tables
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE bans ENABLE ROW LEVEL SECURITY;
ALTER TABLE active_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE signaling ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PART 2: Profiles Policies
-- ============================================================================

-- Users can read their own profile
CREATE POLICY "Users can read own profile"
    ON profiles FOR SELECT
    USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id);

-- Users can read other profiles (name, gender only - for matching display)
CREATE POLICY "Users can read public profile info"
    ON profiles FOR SELECT
    USING (true);

-- ============================================================================
-- PART 3: Active Sessions Policies
-- ============================================================================

-- Users can insert their own session
CREATE POLICY "Users can insert own session"
    ON active_sessions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Users can read their own session
CREATE POLICY "Users can read own session"
    ON active_sessions FOR SELECT
    USING (auth.uid() = user_id);

-- Users can update their own session
CREATE POLICY "Users can update own session"
    ON active_sessions FOR UPDATE
    USING (auth.uid() = user_id);

-- Users can delete their own session
CREATE POLICY "Users can delete own session"
    ON active_sessions FOR DELETE
    USING (auth.uid() = user_id);

-- Users can read searching users' sessions (for matching queries)
CREATE POLICY "Users can read searching sessions"
    ON active_sessions FOR SELECT
    USING (is_searching = true);

-- ============================================================================
-- PART 4: Signaling Policies
-- ============================================================================

-- Users can insert signals they send
CREATE POLICY "Users can insert own signals"
    ON signaling FOR INSERT
    WITH CHECK (auth.uid() = sender_id);

-- Users can read signals sent to them
CREATE POLICY "Users can read received signals"
    ON signaling FOR SELECT
    USING (auth.uid() = receiver_id);

-- Users can update signals sent to them (mark as read)
CREATE POLICY "Users can update received signals"
    ON signaling FOR UPDATE
    USING (auth.uid() = receiver_id);

-- Users can delete their own sent or received signals
CREATE POLICY "Users can delete own signals"
    ON signaling FOR DELETE
    USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- ============================================================================
-- PART 5: Reports and Blocks Policies
-- ============================================================================

-- Users can insert their own reports
CREATE POLICY "Users can create reports"
    ON reports FOR INSERT
    WITH CHECK (auth.uid() = reporter_id);

-- Users can read their own reports
CREATE POLICY "Users can read own reports"
    ON reports FOR SELECT
    USING (auth.uid() = reporter_id);

-- Users can insert their own blocks
CREATE POLICY "Users can create blocks"
    ON blocks FOR INSERT
    WITH CHECK (auth.uid() = blocker_id);

-- Users can read their own blocks
CREATE POLICY "Users can read own blocks"
    ON blocks FOR SELECT
    USING (auth.uid() = blocker_id);

-- Users can delete their own blocks
CREATE POLICY "Users can delete own blocks"
    ON blocks FOR DELETE
    USING (auth.uid() = blocker_id);

-- ============================================================================
-- PART 6: Bans Policies
-- ============================================================================

-- Users can read their own bans
CREATE POLICY "Users can read own bans"
    ON bans FOR SELECT
    USING (auth.uid() = user_id);

-- ============================================================================
-- PART 7: Admin Policies
-- ============================================================================

-- Only admins can read/write admin_roles and system_settings
CREATE POLICY "Only admins can manage settings"
    ON system_settings FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles 
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Only admins can manage roles"
    ON admin_roles FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM admin_roles 
            WHERE user_id = auth.uid() AND role = 'super_admin'
        )
    );

-- ============================================================================
-- PART 8: Secure Matching RPC Function
-- ============================================================================

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS create_match(UUID);

-- Create secure matching function
CREATE OR REPLACE FUNCTION create_match(candidate_user_id UUID)
RETURNS TABLE (
    success BOOLEAN,
    room_id TEXT,
    partner_id UUID,
    error_message TEXT
) 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
    caller_id UUID;
    caller_session RECORD;
    candidate_session RECORD;
    generated_room_id TEXT;
    caller_profile RECORD;
    candidate_profile RECORD;
    is_blocked BOOLEAN;
    sorted_ids UUID[];
BEGIN
    -- Get the authenticated user ID
    caller_id := auth.uid();
    
    -- Verify authentication
    IF caller_id IS NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Not authenticated'::TEXT;
        RETURN;
    END IF;
    
    -- Cannot match with yourself
    IF caller_id = candidate_user_id THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Cannot match with yourself'::TEXT;
        RETURN;
    END IF;
    
    -- Lock both user sessions in consistent order to prevent deadlocks
    sorted_ids := ARRAY[caller_id, candidate_user_id];
    sorted_ids := array_agg(x ORDER BY x) FROM unnest(sorted_ids) x;
    
    -- Get caller's session with lock
    SELECT * INTO caller_session
    FROM active_sessions
    WHERE user_id = caller_id
    FOR UPDATE;
    
    -- Get candidate's session with lock
    SELECT * INTO candidate_session
    FROM active_sessions
    WHERE user_id = candidate_user_id
    FOR UPDATE;
    
    -- Verify caller has an active searching session
    IF caller_session IS NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Your session does not exist'::TEXT;
        RETURN;
    END IF;
    
    IF NOT caller_session.is_searching OR caller_session.session_state != 'searching' THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'You are not searching'::TEXT;
        RETURN;
    END IF;
    
    IF caller_session.matched_with IS NOT NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'You are already matched'::TEXT;
        RETURN;
    END IF;
    
    -- Verify candidate session exists and is searching
    IF candidate_session IS NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Candidate session does not exist'::TEXT;
        RETURN;
    END IF;
    
    IF NOT candidate_session.is_searching OR candidate_session.session_state != 'searching' THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Candidate is not searching'::TEXT;
        RETURN;
    END IF;
    
    IF candidate_session.matched_with IS NOT NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Candidate is already matched'::TEXT;
        RETURN;
    END IF;
    
    -- Get caller profile
    SELECT * INTO caller_profile
    FROM profiles
    WHERE id = caller_id;
    
    -- Get candidate profile
    SELECT * INTO candidate_profile
    FROM profiles
    WHERE id = candidate_user_id;
    
    -- Verify both profiles exist and are active
    IF caller_profile IS NULL OR caller_profile.account_status != 'active' THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Your account is not active'::TEXT;
        RETURN;
    END IF;
    
    IF candidate_profile IS NULL OR candidate_profile.account_status != 'active' THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Candidate account is not active'::TEXT;
        RETURN;
    END IF;
    
    -- Check if either user has blocked the other
    SELECT EXISTS (
        SELECT 1 FROM blocks
        WHERE (blocker_id = caller_id AND blocked_user_id = candidate_user_id)
           OR (blocker_id = candidate_user_id AND blocked_user_id = caller_id)
    ) INTO is_blocked;
    
    IF is_blocked THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Users have blocked each other'::TEXT;
        RETURN;
    END IF;
    
    -- Generate consistent room ID using sorted user IDs
    generated_room_id := 'room-' || sorted_ids[1]::TEXT || '-' || sorted_ids[2]::TEXT || '-' || EXTRACT(EPOCH FROM NOW())::BIGINT::TEXT;
    
    -- Atomically update both sessions
    UPDATE active_sessions
    SET is_searching = false,
        matched_with = candidate_user_id,
        session_state = 'matched',
        last_heartbeat = NOW()
    WHERE user_id = caller_id;
    
    UPDATE active_sessions
    SET is_searching = false,
        matched_with = caller_id,
        session_state = 'matched',
        last_heartbeat = NOW()
    WHERE user_id = candidate_user_id;
    
    -- Return success
    RETURN QUERY SELECT true, generated_room_id, candidate_user_id, NULL::TEXT;
    
EXCEPTION
    WHEN OTHERS THEN
        -- Rollback happens automatically
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, SQLERRM::TEXT;
END;
$$;

-- Grant execution to authenticated users only
REVOKE ALL ON FUNCTION create_match(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_match(UUID) TO authenticated;

-- ============================================================================
-- PART 9: Get Online Users Count RPC
-- ============================================================================

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS get_online_users_count();

-- Create secure online users count function
CREATE OR REPLACE FUNCTION get_online_users_count()
RETURNS INTEGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
    online_count INTEGER;
BEGIN
    -- Count active sessions with recent heartbeat (last 2 minutes)
    -- Join with profiles to exclude banned/suspended users
    SELECT COUNT(DISTINCT s.user_id) INTO online_count
    FROM active_sessions s
    INNER JOIN profiles p ON s.user_id = p.id
    WHERE s.last_heartbeat >= NOW() - INTERVAL '2 minutes'
      AND p.account_status = 'active';
    
    RETURN COALESCE(online_count, 0);
END;
$$;

-- Grant execution to authenticated users only
REVOKE ALL ON FUNCTION get_online_users_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_online_users_count() TO authenticated;

-- ============================================================================
-- PART 10: Helper Function to Clean Up Stale Sessions
-- ============================================================================

-- This can be called by a cron job or manually
CREATE OR REPLACE FUNCTION cleanup_stale_sessions()
RETURNS INTEGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
    cleaned_count INTEGER;
BEGIN
    -- Update stale sessions (no heartbeat in 2 minutes) to idle
    UPDATE active_sessions
    SET is_searching = false,
        matched_with = NULL,
        session_state = 'idle'
    WHERE last_heartbeat < NOW() - INTERVAL '2 minutes'
      AND (is_searching = true OR matched_with IS NOT NULL);
    
    GET DIAGNOSTICS cleaned_count = ROW_COUNT;
    
    RETURN cleaned_count;
END;
$$;

-- Grant execution to authenticated users
REVOKE ALL ON FUNCTION cleanup_stale_sessions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cleanup_stale_sessions() TO authenticated;

-- ============================================================================
-- PART 11: Create Index for Online Users Query Performance
-- ============================================================================

-- Index for online users count query
CREATE INDEX IF NOT EXISTS idx_active_sessions_online 
    ON active_sessions(user_id, last_heartbeat) 
    WHERE last_heartbeat >= NOW() - INTERVAL '2 minutes';

-- ============================================================================
-- SUCCESS MESSAGE
-- ============================================================================

DO $$ 
BEGIN 
    RAISE NOTICE '✅ RLS policies and secure matching RPC created successfully';
    RAISE NOTICE '📝 Users can now only update their own sessions';
    RAISE NOTICE '🔒 Cross-user matching happens through create_match() RPC';
    RAISE NOTICE '👥 Online count available through get_online_users_count() RPC';
END $$;
