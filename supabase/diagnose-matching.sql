-- Diagnostic queries for matching RPC failure
-- Run these when you see "You are not available for matching" error

-- 1. Check both users' active_sessions state
SELECT 
    user_id,
    is_searching,
    session_state,
    matched_with,
    last_heartbeat,
    NOW() - last_heartbeat AS heartbeat_age
FROM active_sessions
WHERE user_id IN ('<USER_A_ID>', '<USER_B_ID>')
ORDER BY user_id;

-- 2. Check if there are duplicate sessions (shouldn't be possible with UNIQUE constraint)
SELECT 
    user_id,
    COUNT(*) as session_count
FROM active_sessions
GROUP BY user_id
HAVING COUNT(*) > 1;

-- 3. Check both users' profiles
SELECT 
    id,
    name,
    account_status,
    is_profile_complete
FROM profiles
WHERE id IN ('<USER_A_ID>', '<USER_B_ID>');

-- 4. Check for blocks between users
SELECT *
FROM blocks
WHERE (blocker_id = '<USER_A_ID>' AND blocked_user_id = '<USER_B_ID>')
   OR (blocker_id = '<USER_B_ID>' AND blocked_user_id = '<USER_A_ID>');

-- 5. Check active bans
SELECT *
FROM bans
WHERE user_id IN ('<USER_A_ID>', '<USER_B_ID>')
  AND is_active = true
  AND (expires_at IS NULL OR expires_at > NOW());

-- Expected results for successful match:
-- Query 1: Both users should have is_searching=true, session_state='searching', matched_with=NULL
-- Query 2: Should return 0 rows (no duplicates)
-- Query 3: Both should have account_status='active', is_profile_complete=true
-- Query 4: Should return 0 rows (no blocks)
-- Query 5: Should return 0 rows (no active bans)
