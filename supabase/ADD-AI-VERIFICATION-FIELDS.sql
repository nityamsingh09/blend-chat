-- =============================================================================
-- ADD AI VERIFICATION FIELDS TO PROFILES TABLE
-- =============================================================================
-- Adds fields to store AI gender verification data
-- Run this in Supabase SQL Editor after FINAL-FIX-CORRECTED.sql
-- =============================================================================

BEGIN;

-- Add AI verification fields to profiles table
ALTER TABLE public.profiles 
    ADD COLUMN IF NOT EXISTS gender_verified_by_ai BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS gender_confidence DECIMAL(5,2),
    ADD COLUMN IF NOT EXISTS gender_verified_at TIMESTAMPTZ;

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.gender_verified_by_ai IS 'Whether gender was verified using AI facial detection';
COMMENT ON COLUMN public.profiles.gender_confidence IS 'AI confidence percentage (0-100)';
COMMENT ON COLUMN public.profiles.gender_verified_at IS 'Timestamp when AI verification was completed';

-- Create index for verified profiles
CREATE INDEX IF NOT EXISTS idx_profiles_gender_verified ON public.profiles(gender_verified_by_ai);

-- Update constraint: profile can only be complete if gender is AI-verified
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profile_complete_check;
ALTER TABLE public.profiles 
    ADD CONSTRAINT profile_complete_check 
    CHECK (
        is_profile_complete = FALSE 
        OR (
            is_profile_complete = TRUE 
            AND name IS NOT NULL 
            AND name != '' 
            AND gender IS NOT NULL 
            AND gender_verified_by_ai = TRUE
            AND gender_confidence >= 50.0
            AND date_of_birth IS NOT NULL
        )
    );

COMMIT;

-- Verification queries
-- SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'profiles' AND column_name LIKE '%gender%';
-- SELECT * FROM profiles WHERE gender_verified_by_ai = true;
