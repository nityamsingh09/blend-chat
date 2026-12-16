-- Fix create_match RPC with clearer error messages and atomic validation
-- This replaces the existing create_match function with improved diagnostics

-- Drop existing function
DROP FUNCTION IF EXISTS create_match(UUID);

-- Recreate with better error messages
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
    
    -- Check caller is searching (this is likely where "You are not available for matching" comes from)
    IF NOT caller_session.is_searching THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 
            'You are not available for matching (is_searching=' || caller_session.is_searching::TEXT || 
            ', state=' || caller_session.session_state || ')'::TEXT;
        RETURN;
    END IF;
    
    IF caller_session.session_state != 'searching' THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 
            'You are not available for matching (state=' || caller_session.session_state || 
            ', is_searching=' || caller_session.is_searching::TEXT || ')'::TEXT;
        RETURN;
    END IF;
    
    IF caller_session.matched_with IS NOT NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 
            'You are already matched with ' || caller_session.matched_with::TEXT;
        RETURN;
    END IF;
    
    -- Verify candidate session exists and is searching
    IF candidate_session IS NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Candidate session does not exist'::TEXT;
        RETURN;
    END IF;
    
    IF NOT candidate_session.is_searching THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 
            'Candidate is not available (is_searching=' || candidate_session.is_searching::TEXT || 
            ', state=' || candidate_session.session_state || ')'::TEXT;
        RETURN;
    END IF;
    
    IF candidate_session.session_state != 'searching' THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 
            'Candidate is not available (state=' || candidate_session.session_state || 
            ', is_searching=' || candidate_session.is_searching::TEXT || ')'::TEXT;
        RETURN;
    END IF;
    
    IF candidate_session.matched_with IS NOT NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 
            'Candidate is already matched with ' || candidate_session.matched_with::TEXT;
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
    IF caller_profile IS NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Your profile does not exist'::TEXT;
        RETURN;
    END IF;
    
    IF caller_profile.account_status != 'active' THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 
            'Your account is not active (status=' || caller_profile.account_status || ')'::TEXT;
        RETURN;
    END IF;
    
    IF candidate_profile IS NULL THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 'Candidate profile does not exist'::TEXT;
        RETURN;
    END IF;
    
    IF candidate_profile.account_status != 'active' THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, 
            'Candidate account is not active (status=' || candidate_profile.account_status || ')'::TEXT;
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
        RETURN QUERY SELECT false, NULL::TEXT, NULL::UUID, ('RPC Exception: ' || SQLERRM)::TEXT;
END;
$$;

-- Grant execution to authenticated users only
REVOKE ALL ON FUNCTION create_match(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_match(UUID) TO authenticated;

-- Verification
DO $$ 
BEGIN 
    RAISE NOTICE '✅ create_match() function updated with better error messages';
    RAISE NOTICE '📋 Error messages now include actual session state values';
    RAISE NOTICE '🔍 If match fails, the error will show is_searching and session_state values';
END $$;
