-- Enable Supabase Realtime for signaling table
-- CRITICAL FIX: Without this, WebRTC offers/answers never reach the other browser

-- ============================================================================
-- DIAGNOSIS
-- ============================================================================
-- The signaling flow uses Postgres Changes subscription:
--   Browser A: INSERT into signaling table with receiver_id = userB
--   Browser B: Subscribed to INSERT events WHERE receiver_id = userB
-- 
-- However, Postgres Changes only work if the table is in the Realtime publication!
-- Without this, Browser B's subscription is SUBSCRIBED but never receives events.
-- ============================================================================

-- Check current Realtime publications
SELECT 
    schemaname,
    tablename,
    pubname
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime'
ORDER BY tablename;

-- Enable Realtime for signaling table
ALTER PUBLICATION supabase_realtime ADD TABLE signaling;

-- Verify it was added
SELECT 
    schemaname,
    tablename,
    pubname
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime' 
  AND tablename = 'signaling';

-- Expected result: One row showing signaling in supabase_realtime publication

-- ============================================================================
-- VERIFICATION
-- ============================================================================
-- After running this script:
-- 1. Browser B will receive INSERT events when Browser A sends signals
-- 2. Offers, answers, and ICE candidates will be delivered
-- 3. WebRTC connection will establish successfully

DO $$ 
BEGIN 
    RAISE NOTICE '✅ Realtime enabled for signaling table';
    RAISE NOTICE '📡 WebRTC signaling messages will now be delivered via Postgres Changes';
    RAISE NOTICE '🔄 Both browsers must hard refresh (Cmd+Shift+R) to reconnect to Realtime';
    RAISE NOTICE '🎥 Test: Two users should now successfully connect via WebRTC';
END $$;
