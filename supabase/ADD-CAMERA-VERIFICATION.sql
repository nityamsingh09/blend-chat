-- =============================================================================
-- ADD CAMERA LIVENESS VERIFICATION FIELDS
-- =============================================================================
-- Adds fields to store camera liveness verification data (not gender detection)
-- Run this in Supabase SQL Editor
-- =============================================================================

BEGIN;

-- Add camera verification fields to profiles table
ALTER TABLE public.profiles 
    ADD COLUMN IF NOT EXISTS camera_verified BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS camera_verified_at TIMESTAMPTZ;

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.camera_verified IS 'Whether user completed camera liveness verification';
COMMENT ON COLUMN public.profiles.camera_verified_at IS 'Timestamp when camera verification was completed';

-- Create index for verified profiles
CREATE INDEX IF NOT EXISTS idx_profiles_camera_verified ON public.profiles(camera_verified);

COMMIT;

-- Verification queries
-- SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'profiles' AND column_name LIKE '%camera%';
-- SELECT * FROM profiles WHERE camera_verified = true;
