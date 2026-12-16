-- Add optional liveness verification metadata columns
-- This is optional but recommended for audit/debugging purposes

ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS liveness_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS liveness_real_score NUMERIC,
ADD COLUMN IF NOT EXISTS liveness_paper_score NUMERIC,
ADD COLUMN IF NOT EXISTS liveness_screen_score NUMERIC,
ADD COLUMN IF NOT EXISTS liveness_challenges_completed TEXT[], -- Array of challenge types completed
ADD COLUMN IF NOT EXISTS liveness_verification_at TIMESTAMPTZ;

-- Add comment explaining columns
COMMENT ON COLUMN profiles.liveness_verified IS 'Whether liveness detection passed (true) or failed (false)';
COMMENT ON COLUMN profiles.liveness_real_score IS 'Anti-spoofing real face score (0-1, higher is more confident)';
COMMENT ON COLUMN profiles.liveness_paper_score IS 'Anti-spoofing paper/photo score (0-1, should be low)';
COMMENT ON COLUMN profiles.liveness_screen_score IS 'Anti-spoofing screen/display score (0-1, should be low)';
COMMENT ON COLUMN profiles.liveness_challenges_completed IS 'List of liveness challenges completed (e.g., head_pan_left, mouth_open)';
COMMENT ON COLUMN profiles.liveness_verification_at IS 'Timestamp when liveness verification was performed';

-- Create index for querying verified profiles
CREATE INDEX IF NOT EXISTS idx_profiles_liveness_verified 
ON profiles(liveness_verified) 
WHERE liveness_verified = TRUE;

-- Create index for checking verification timestamps
CREATE INDEX IF NOT EXISTS idx_profiles_liveness_verification_at 
ON profiles(liveness_verification_at DESC);
