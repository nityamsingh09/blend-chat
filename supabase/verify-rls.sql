-- Verification Script for RLS and Matching RPC
-- Run this after applying rls-and-matching-rpc.sql

-- ============================================================================
-- CHECK 1: Verify RLS is enabled
-- ============================================================================

SELECT 
    tablename,
    CASE WHEN rowsecurity THEN '✅ Enabled' ELSE '❌ Disabled' END AS rls_status
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY tablename;

-- Expected: All tables show '✅ Enabled'

-- ============================================================================
-- CHECK 2: Count RLS policies
-- ============================================================================

SELECT 
    tablename,
    COUNT(*) AS policy_count
FROM pg_policies 
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;

-- Expected:
-- active_sessions: 5 policies
-- blocks: 3 policies
-- profiles: 3 policies
-- reports: 2 policies
-- signaling: 4 policies
-- bans: 1 policy
-- admin_roles: 1 policy
-- system_settings: 1 policy

-- ============================================================================
-- CHECK 3: Verify RPC functions exist
-- ============================================================================

SELECT 
    proname AS function_name,
    proargnames AS argument_names,
    CASE 
        WHEN prosecdef THEN '✅ SECURITY DEFINER' 
        ELSE '❌ SECURITY INVOKER' 
    END AS security_mode
FROM pg_proc 
WHERE proname IN ('create_match', 'get_online_users_count', 'cleanup_stale_sessions')
ORDER BY proname;

-- Expected: All 3 functions with SECURITY DEFINER

-- ============================================================================
-- CHECK 4: Test get_online_users_count RPC
-- ============================================================================

SELECT get_online_users_count() AS online_users;

-- Expected: Returns integer (0 or more)

-- ============================================================================
-- CHECK 5: Check active_sessions structure
-- ============================================================================

SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'active_sessions'
ORDER BY ordinal_position;

-- Expected columns:
-- id, user_id, is_searching, matched_with, session_state, last_heartbeat, created_at

-- ============================================================================
-- CHECK 6: Verify unique constraint on user_id
-- ============================================================================

SELECT
    conname AS constraint_name,
    contype AS constraint_type
FROM pg_constraint
WHERE conrelid = 'active_sessions'::regclass
  AND contype = 'u';

-- Expected: active_sessions_user_id_key (unique constraint)

-- ============================================================================
-- CHECK 7: Test cleanup function (dry run - just count)
-- ============================================================================

SELECT COUNT(*) AS stale_sessions_count
FROM active_sessions
WHERE last_heartbeat < NOW() - INTERVAL '2 minutes'
  AND (is_searching = true OR matched_with IS NOT NULL);

-- Shows how many sessions would be cleaned up

-- ============================================================================
-- CHECK 8: Verify foreign key relationships
-- ============================================================================

SELECT
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
  AND tc.table_name = 'active_sessions';

-- Expected:
-- user_id -> profiles(id)
-- matched_with -> profiles(id)

-- ============================================================================
-- CHECK 9: Test RLS policies (must be run as authenticated user)
-- ============================================================================

-- This will fail if run as postgres admin, should work as authenticated user
-- INSERT INTO active_sessions (user_id, is_searching, session_state) 
-- VALUES (auth.uid(), false, 'idle');

-- To test, you need to use Supabase client with actual authenticated user

-- ============================================================================
-- CHECK 10: Verify indexes exist
-- ============================================================================

SELECT
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public' 
  AND tablename IN ('active_sessions', 'signaling', 'blocks')
ORDER BY tablename, indexname;

-- Expected: Multiple indexes for performance

-- ============================================================================
-- SUMMARY
-- ============================================================================

DO $$ 
DECLARE
    rls_enabled_count INTEGER;
    expected_tables INTEGER := 8;
    rpc_count INTEGER;
    expected_rpcs INTEGER := 3;
BEGIN
    -- Count RLS-enabled tables
    SELECT COUNT(*) INTO rls_enabled_count
    FROM pg_tables 
    WHERE schemaname = 'public' AND rowsecurity = true;
    
    -- Count RPC functions
    SELECT COUNT(*) INTO rpc_count
    FROM pg_proc 
    WHERE proname IN ('create_match', 'get_online_users_count', 'cleanup_stale_sessions');
    
    RAISE NOTICE '';
    RAISE NOTICE '╔════════════════════════════════════════════════════╗';
    RAISE NOTICE '║         RLS & MATCHING RPC VERIFICATION            ║';
    RAISE NOTICE '╚════════════════════════════════════════════════════╝';
    RAISE NOTICE '';
    
    IF rls_enabled_count = expected_tables THEN
        RAISE NOTICE '✅ RLS: % of % tables have RLS enabled', rls_enabled_count, expected_tables;
    ELSE
        RAISE NOTICE '❌ RLS: Only % of % tables have RLS enabled', rls_enabled_count, expected_tables;
    END IF;
    
    IF rpc_count = expected_rpcs THEN
        RAISE NOTICE '✅ RPCs: % of % functions created', rpc_count, expected_rpcs;
    ELSE
        RAISE NOTICE '❌ RPCs: Only % of % functions found', rpc_count, expected_rpcs;
    END IF;
    
    RAISE NOTICE '';
    
    IF rls_enabled_count = expected_tables AND rpc_count = expected_rpcs THEN
        RAISE NOTICE '🎉 All verification checks passed!';
        RAISE NOTICE '📝 Ready for client testing';
    ELSE
        RAISE NOTICE '⚠️  Some checks failed - review output above';
    END IF;
    
    RAISE NOTICE '';
END $$;
