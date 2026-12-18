-- Add Community Statistics RPC Function
-- Run this in Supabase SQL Editor
-- This provides aggregate counts for the dashboard without exposing individual user data

-- ============================================================================
-- Community Statistics RPC Function
-- ============================================================================

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS get_community_stats();

-- Create secure community statistics function
-- Returns aggregate counts only - no individual user data exposed
CREATE OR REPLACE FUNCTION get_community_stats()
RETURNS TABLE (
    total_members BIGINT,
    male_members BIGINT,
    female_members BIGINT,
    users_online INTEGER
) 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
    total_count BIGINT;
    male_count BIGINT;
    female_count BIGINT;
    online_count INTEGER;
BEGIN
    -- Verify authentication
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;
    
    -- Count total registered members with complete profiles
    -- Only count active accounts (exclude suspended/banned)
    SELECT COUNT(*) INTO total_count
    FROM profiles
    WHERE is_profile_complete = true
      AND account_status = 'active';
    
    -- Count male members
    SELECT COUNT(*) INTO male_count
    FROM profiles
    WHERE is_profile_complete = true
      AND account_status = 'active'
      AND gender = 'male';
    
    -- Count female members
    SELECT COUNT(*) INTO female_count
    FROM profiles
    WHERE is_profile_complete = true
      AND account_status = 'active'
      AND gender = 'female';
    
    -- Count online users (recent heartbeat within 2 minutes)
    SELECT COUNT(DISTINCT s.user_id) INTO online_count
    FROM active_sessions s
    INNER JOIN profiles p ON s.user_id = p.id
    WHERE s.last_heartbeat >= NOW() - INTERVAL '2 minutes'
      AND p.account_status = 'active'
      AND p.is_profile_complete = true;
    
    -- Return aggregate counts
    RETURN QUERY SELECT 
        COALESCE(total_count, 0),
        COALESCE(male_count, 0),
        COALESCE(female_count, 0),
        COALESCE(online_count, 0);
    
EXCEPTION
    WHEN OTHERS THEN
        -- Log error but don't expose internal details
        RAISE WARNING 'Error in get_community_stats: %', SQLERRM;
        -- Return zeros on error
        RETURN QUERY SELECT 0::BIGINT, 0::BIGINT, 0::BIGINT, 0::INTEGER;
END;
$$;

-- Grant execution to authenticated users only
REVOKE ALL ON FUNCTION get_community_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_community_stats() TO authenticated;

-- Add comment
COMMENT ON FUNCTION get_community_stats() IS 'Returns aggregate community statistics for authenticated users. Only exposes counts, never individual user data.';

-- ============================================================================
-- Create Index for Performance
-- ============================================================================

-- Index to optimize community stats queries
CREATE INDEX IF NOT EXISTS idx_profiles_stats 
    ON profiles(is_profile_complete, account_status, gender) 
    WHERE is_profile_complete = true AND account_status = 'active';

-- ============================================================================
-- SUCCESS MESSAGE
-- ============================================================================

DO $$ 
BEGIN 
    RAISE NOTICE '✅ Community statistics RPC created successfully';
    RAISE NOTICE '📊 Function: get_community_stats()';
    RAISE NOTICE '🔒 Security: Only authenticated users, aggregate counts only';
    RAISE NOTICE '📈 Returns: total_members, male_members, female_members, users_online';
END $$;
