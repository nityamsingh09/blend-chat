-- Enable Supabase Realtime for active_sessions table
-- Run this in Supabase SQL Editor if Realtime subscriptions aren't working

-- Check current Realtime publications
SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';

-- Enable Realtime for active_sessions table
ALTER PUBLICATION supabase_realtime ADD TABLE active_sessions;

-- Verify it was added
SELECT 
    schemaname,
    tablename,
    pubname
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime' 
  AND tablename = 'active_sessions';

-- Expected result: One row showing active_sessions in supabase_realtime publication

-- If you need to remove and re-add:
-- ALTER PUBLICATION supabase_realtime DROP TABLE active_sessions;
-- ALTER PUBLICATION supabase_realtime ADD TABLE active_sessions;

DO $$ 
BEGIN 
    RAISE NOTICE '✅ Realtime enabled for active_sessions table';
    RAISE NOTICE '📡 Clients can now subscribe to UPDATE events on this table';
    RAISE NOTICE '🔄 Subscriptions will fire when matched_with or session_state changes';
END $$;
