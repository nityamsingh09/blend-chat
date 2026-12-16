-- Fix the profile creation trigger to not insert invalid data
-- This prevents "permission denied" errors caused by constraint violations

-- Drop the existing trigger and function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create a new function that doesn't insert invalid data
-- Instead, it only creates a profile record when the user completes their profile
-- This approach is cleaner and avoids constraint violations

-- Note: We'll handle profile creation during the profile completion step
-- using UPSERT, which is safer and more explicit

-- Clean up any existing empty/invalid profiles that may have been created by the old trigger
-- BE CAREFUL: This only deletes profiles with empty names AND incomplete profiles
DELETE FROM public.profiles 
WHERE name = '' 
  AND is_profile_complete = false
  AND date_of_birth = CURRENT_DATE;

-- Verify the cleanup
SELECT 
    id,
    name,
    gender,
    date_of_birth,
    is_profile_complete,
    account_status,
    created_at
FROM public.profiles
ORDER BY created_at DESC
LIMIT 10;
