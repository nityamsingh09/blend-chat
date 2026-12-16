-- =============================================================================
-- ADD FACE-API.JS GENDER DETECTION FIELDS TO PROFILES TABLE
-- =============================================================================
-- Adds fields to store face-api.js ageGenderNet model predictions
-- Run this in Supabase SQL Editor
-- =============================================================================

BEGIN;

-- Add face-api.js gender detection fields to profiles table
ALTER TABLE public.profiles 
    ADD COLUMN IF NOT EXISTS gender_model TEXT DEFAULT 'face-api.js',
    ADD COLUMN IF NOT EXISTS gender_estimated_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS gender_probability DECIMAL(5,4),
    ADD COLUMN IF NOT EXISTS gender_detection_frames INTEGER DEFAULT 0;

-- Add comments for documentation
COMMENT ON COLUMN public.profiles.gender_model IS 'AI model used for gender detection (face-api.js ageGenderNet)';
COMMENT ON COLUMN public.profiles.gender_estimated_at IS 'Timestamp when gender was estimated by AI model';
COMMENT ON COLUMN public.profiles.gender_probability IS 'Model probability/confidence (0-1) for detected gender';
COMMENT ON COLUMN public.profiles.gender_detection_frames IS 'Number of frames analyzed for gender detection';

-- Create index for model-detected profiles
CREATE INDEX IF NOT EXISTS idx_profiles_gender_model ON public.profiles(gender_model);
CREATE INDEX IF NOT EXISTS idx_profiles_gender_estimated ON public.profiles(gender_estimated_at);

-- Update constraint: profile can only be complete if gender is set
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
            AND gender_model IS NOT NULL
            AND gender_probability IS NOT NULL
            AND gender_probability >= 0.5
            AND date_of_birth IS NOT NULL
        )
    );

COMMIT;

-- Verification queries
-- SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'profiles' AND column_name LIKE '%gender%';
-- SELECT * FROM profiles WHERE gender_model = 'face-api.js';
