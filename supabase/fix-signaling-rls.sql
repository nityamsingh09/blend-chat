-- Fix Signaling RLS Policies for WebRTC
-- This fixes the 403 Forbidden error when inserting signaling messages

-- ============================================================================
-- DIAGNOSIS
-- ============================================================================
-- Error: POST /rest/v1/signaling returns 403 Forbidden
-- Code: 42501 (new row violates row-level security policy)
-- 
-- Current policy: WITH CHECK (auth.uid() = sender_id)
-- 
-- Possible causes:
-- 1. auth.uid() returns NULL (user not authenticated)
-- 2. sender_id doesn't match auth.uid() (wrong user ID passed)
-- 3. Policy doesn't exist or is incorrectly defined
-- 4. RLS is enabled but no policies exist
-- ============================================================================

-- Drop existing policies to recreate them correctly
DROP POLICY IF EXISTS "Users can insert own signals" ON signaling;
DROP POLICY IF EXISTS "Users can read received signals" ON signaling;
DROP POLICY IF EXISTS "Users can update received signals" ON signaling;
DROP POLICY IF EXISTS "Users can delete own signals" ON signaling;

-- ============================================================================
-- PART 1: INSERT Policy
-- ============================================================================
-- Allow users to insert signals where they are the sender
-- AND the sender_id matches their authenticated user ID
CREATE POLICY "Users can insert own signals"
    ON signaling 
    FOR INSERT
    WITH CHECK (
        auth.uid() IS NOT NULL 
        AND auth.uid() = sender_id
    );

-- ============================================================================
-- PART 2: SELECT Policy
-- ============================================================================
-- Allow users to read signals where they are EITHER the sender OR receiver
-- This is important for:
-- - Receiver to get offers/answers/ICE candidates via Realtime
-- - Sender to verify their signals were inserted (debugging)
CREATE POLICY "Users can read own signals"
    ON signaling 
    FOR SELECT
    USING (
        auth.uid() IS NOT NULL 
        AND (auth.uid() = sender_id OR auth.uid() = receiver_id)
    );

-- ============================================================================
-- PART 3: UPDATE Policy
-- ============================================================================
-- Allow users to update signals sent to them (mark as read)
CREATE POLICY "Users can update received signals"
    ON signaling 
    FOR UPDATE
    USING (
        auth.uid() IS NOT NULL 
        AND auth.uid() = receiver_id
    )
    WITH CHECK (
        auth.uid() IS NOT NULL 
        AND auth.uid() = receiver_id
    );

-- ============================================================================
-- PART 4: DELETE Policy
-- ============================================================================
-- Allow users to delete signals they sent or received (cleanup)
CREATE POLICY "Users can delete own signals"
    ON signaling 
    FOR DELETE
    USING (
        auth.uid() IS NOT NULL 
        AND (auth.uid() = sender_id OR auth.uid() = receiver_id)
    );

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Check RLS is enabled
SELECT 
    tablename,
    rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename = 'signaling';

-- Check all policies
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

-- Expected: 4 policies (INSERT, SELECT, UPDATE, DELETE)

DO $$ 
BEGIN 
    RAISE NOTICE '✅ Signaling RLS policies recreated';
    RAISE NOTICE '📝 Users can INSERT signals where sender_id = auth.uid()';
    RAISE NOTICE '📖 Users can SELECT signals where they are sender OR receiver';
    RAISE NOTICE '✏️  Users can UPDATE signals where they are receiver (mark as read)';
    RAISE NOTICE '🗑️  Users can DELETE signals where they are sender OR receiver';
    RAISE NOTICE '';
    RAISE NOTICE '🔧 Key change: SELECT now allows reading own sent signals';
    RAISE NOTICE '   This fixes: 1) Realtime delivery, 2) .select() after insert';
    RAISE NOTICE '';
    RAISE NOTICE '⚠️  If still getting 403:';
    RAISE NOTICE '   1. Check auth.uid() is not NULL (user is authenticated)';
    RAISE NOTICE '   2. Check sender_id matches auth.uid() exactly';
    RAISE NOTICE '   3. Check profiles table has row for auth.uid()';
    RAISE NOTICE '   4. Run verify-signaling-setup.sql for diagnostics';
END $$;
