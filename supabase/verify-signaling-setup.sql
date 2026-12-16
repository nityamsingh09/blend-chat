-- Verify complete signaling setup for WebRTC
-- Run this to diagnose signaling issues

-- ============================================================================
-- 1. Check if signaling table exists
-- ============================================================================
SELECT 
    table_name,
    table_type
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name = 'signaling';

-- Expected: 1 row (BASE TABLE)

-- ============================================================================
-- 2. Check signaling table structure
-- ============================================================================
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'signaling'
ORDER BY ordinal_position;

-- Expected columns: id, sender_id, receiver_id, signal_type, signal_data, is_read, created_at, expires_at

-- ============================================================================
-- 3. Check RLS is enabled
-- ============================================================================
SELECT 
    tablename,
    rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename = 'signaling';

-- Expected: rowsecurity = true

-- ============================================================================
-- 4. Check RLS policies
-- ============================================================================
SELECT 
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'signaling'
ORDER BY policyname;

-- Expected policies:
-- - Users can insert own signals (INSERT)
-- - Users can read received signals (SELECT)
-- - Users can update received signals (UPDATE)
-- - Users can delete own signals (DELETE)

-- ============================================================================
-- 5. Check Realtime publication (CRITICAL)
-- ============================================================================
SELECT 
    schemaname,
    tablename,
    pubname
FROM pg_publication_tables
WHERE tablename = 'signaling'
  AND pubname = 'supabase_realtime';

-- Expected: 1 row
-- If 0 rows: RUN enable-signaling-realtime.sql

-- ============================================================================
-- 6. Check recent signaling activity
-- ============================================================================
SELECT 
    id,
    sender_id,
    receiver_id,
    signal_type,
    is_read,
    created_at,
    NOW() - created_at AS age
FROM signaling
ORDER BY created_at DESC
LIMIT 10;

-- Shows recent signaling messages
-- If offers are sent but never read, Realtime is not delivering them

-- ============================================================================
-- 7. Check for stale signals
-- ============================================================================
SELECT 
    signal_type,
    COUNT(*) as count,
    COUNT(*) FILTER (WHERE is_read = false) as unread_count
FROM signaling
GROUP BY signal_type;

-- If many unread signals, they're not being received via Realtime

-- ============================================================================
-- 8. Clean up old signals (optional)
-- ============================================================================
-- Uncomment to delete signals older than 5 minutes:
-- DELETE FROM signaling WHERE created_at < NOW() - INTERVAL '5 minutes';

-- ============================================================================
-- 9. Test INSERT permission (manual test)
-- ============================================================================
-- You can test from authenticated session:
/*
-- Set your user ID
SET SESSION "request.jwt.claims" = '{"sub": "<YOUR_USER_ID>"}';

-- Try inserting a test signal
INSERT INTO signaling (sender_id, receiver_id, signal_type, signal_data)
VALUES (
    '<YOUR_USER_ID>',
    '<ANOTHER_USER_ID>',
    'ice_candidate',
    '{"candidate": "test"}'::jsonb
)
RETURNING *;

-- Expected: 1 row inserted with generated id
-- If error: RLS policy issue
*/

-- ============================================================================
-- 10. Summary
-- ============================================================================
DO $$
DECLARE
    realtime_enabled BOOLEAN;
    rls_enabled BOOLEAN;
    policy_count INTEGER;
BEGIN
    -- Check Realtime
    SELECT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE tablename = 'signaling' AND pubname = 'supabase_realtime'
    ) INTO realtime_enabled;
    
    -- Check RLS
    SELECT rowsecurity FROM pg_tables
    WHERE tablename = 'signaling'
    INTO rls_enabled;
    
    -- Count policies
    SELECT COUNT(*) FROM pg_policies
    WHERE tablename = 'signaling'
    INTO policy_count;
    
    RAISE NOTICE '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
    RAISE NOTICE 'Signaling Setup Summary';
    RAISE NOTICE '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
    RAISE NOTICE 'Realtime enabled: %', CASE WHEN realtime_enabled THEN '✅ YES' ELSE '❌ NO - RUN enable-signaling-realtime.sql' END;
    RAISE NOTICE 'RLS enabled: %', CASE WHEN rls_enabled THEN '✅ YES' ELSE '❌ NO' END;
    RAISE NOTICE 'RLS policies: % (expected 4)', policy_count;
    
    IF realtime_enabled AND rls_enabled AND policy_count = 4 THEN
        RAISE NOTICE '✅ Signaling setup is complete';
        RAISE NOTICE '📡 WebRTC signaling should work correctly';
    ELSE
        RAISE NOTICE '❌ Signaling setup is incomplete';
        IF NOT realtime_enabled THEN
            RAISE NOTICE '🔧 FIX: Run enable-signaling-realtime.sql';
        END IF;
        IF NOT rls_enabled THEN
            RAISE NOTICE '🔧 FIX: Run rls-and-matching-rpc.sql (PART 4)';
        END IF;
        IF policy_count != 4 THEN
            RAISE NOTICE '🔧 FIX: Run rls-and-matching-rpc.sql (PART 4)';
        END IF;
    END IF;
    RAISE NOTICE '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━';
END $$;
