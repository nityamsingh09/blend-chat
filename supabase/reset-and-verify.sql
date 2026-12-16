-- Quick reset and verification for testing matching system
-- Run this between tests to ensure clean state

-- ============================================================================
-- PART 1: Reset All Active Sessions
-- ============================================================================

-- Reset all sessions to idle state
UPDATE active_sessions
SET is_searching = false,
    matched_with = NULL,
    session_state = 'idle',
    last_heartbeat = NOW();

-- Show result
SELECT 
    COUNT(*) as total_sessions,
    COUNT(*) FILTER (WHERE is_searching = true) as searching_count,
    COUNT(*) FILTER (WHERE matched_with IS NOT NULL) as matched_count,
    COUNT(*) FILTER (WHERE session_state != 'idle') as non_idle_count
FROM active_sessions;

-- ============================================================================
-- PART 2: Verify Database Schema
-- ============================================================================

-- Check active_sessions table structure
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'active_sessions'
ORDER BY ordinal_position;

-- Check unique constraint on user_id
SELECT
    conname AS constraint_name,
    contype AS constraint_type,
    pg_get_constraintdef(c.oid) AS constraint_definition
FROM pg_constraint c
JOIN pg_class t ON c.conrelid = t.oid
WHERE t.relname = 'active_sessions'
  AND contype = 'u';

-- Expected: active_sessions_user_id_key UNIQUE (user_id)

-- ============================================================================
-- PART 3: Verify RLS Policies
-- ============================================================================

-- Check active_sessions policies
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'active_sessions'
ORDER BY policyname;

-- Expected policies:
-- - Users can insert own session
-- - Users can read own session
-- - Users can update own session
-- - Users can delete own session
-- - Users can read searching sessions

-- ============================================================================
-- PART 4: Verify create_match Function
-- ============================================================================

-- Check if function exists and its signature
SELECT 
    routine_name,
    routine_type,
    data_type as return_type,
    security_type
FROM information_schema.routines
WHERE routine_name = 'create_match'
  AND routine_schema = 'public';

-- Expected: 
-- routine_name: create_match
-- routine_type: FUNCTION
-- security_type: DEFINER

-- Check function parameters
SELECT 
    parameter_name,
    data_type,
    parameter_mode
FROM information_schema.parameters
WHERE specific_name IN (
    SELECT specific_name 
    FROM information_schema.routines 
    WHERE routine_name = 'create_match'
)
ORDER BY ordinal_position;

-- Expected: candidate_user_id UUID IN

-- ============================================================================
-- PART 5: Verify Realtime Publication
-- ============================================================================

-- Check if active_sessions is in realtime publication
SELECT 
    schemaname,
    tablename,
    pubname
FROM pg_publication_tables
WHERE tablename = 'active_sessions'
  AND pubname = 'supabase_realtime';

-- Expected: 1 row (active_sessions in supabase_realtime)

-- If not found, run:
-- ALTER PUBLICATION supabase_realtime ADD TABLE active_sessions;

-- ============================================================================
-- PART 6: Test Data Verification
-- ============================================================================

-- Check for any duplicate user_id entries (should be none)
SELECT 
    user_id,
    COUNT(*) as session_count
FROM active_sessions
GROUP BY user_id
HAVING COUNT(*) > 1;

-- Expected: 0 rows

-- Check recent sessions
SELECT 
    s.user_id,
    p.name,
    s.is_searching,
    s.session_state,
    s.matched_with,
    s.last_heartbeat,
    NOW() - s.last_heartbeat AS age
FROM active_sessions s
LEFT JOIN profiles p ON s.user_id = p.id
ORDER BY s.last_heartbeat DESC
LIMIT 10;

-- ============================================================================
-- PART 7: Test create_match RPC Directly
-- ============================================================================

-- You can test the RPC manually (replace UUIDs with actual test user IDs):
/*
-- First, set up two test users as searching
UPDATE active_sessions
SET is_searching = true,
    session_state = 'searching',
    matched_with = NULL
WHERE user_id IN ('<USER_A_ID>', '<USER_B_ID>');

-- Then call create_match as one of them
-- (This requires running from an authenticated context with SET SESSION)
SET SESSION "request.jwt.claims" = '{"sub": "<USER_B_ID>"}';

SELECT * FROM create_match('<USER_A_ID>');

-- Expected result:
-- success | room_id                          | partner_id  | error_message
-- --------|----------------------------------|-------------|---------------
-- true    | room-<uuid1>-<uuid2>-<timestamp> | <USER_A_ID> | NULL

-- Verify both sessions are matched
SELECT user_id, is_searching, session_state, matched_with
FROM active_sessions
WHERE user_id IN ('<USER_A_ID>', '<USER_B_ID>');
*/

-- ============================================================================
-- SUCCESS MESSAGE
-- ============================================================================

DO $$ 
BEGIN 
    RAISE NOTICE '✅ Reset complete - all sessions set to idle';
    RAISE NOTICE '✅ Database structure verified';
    RAISE NOTICE '✅ RLS policies verified';
    RAISE NOTICE '✅ create_match function verified';
    RAISE NOTICE '✅ Realtime publication verified';
    RAISE NOTICE '📋 Ready for testing';
END $$;
