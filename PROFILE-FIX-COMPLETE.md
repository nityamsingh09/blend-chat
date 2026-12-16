# Profile Submission Fix - Complete ✅

## What Was Fixed

### 1. **profile.js Client Access Issues**
Fixed all functions to use `getClient()` instead of undefined `supabase` variable:
- ✅ `updateUserProfile()` - now uses UPSERT with proper validation
- ✅ `getProfile()` - uses correct client reference
- ✅ `deleteAccount()` - uses correct client reference

### 2. **Profile Submission Logic**
- ✅ Changed from UPDATE to UPSERT to handle both insert and update cases
- ✅ Added proper age validation (18+) with accurate date calculation
- ✅ Added detailed logging for debugging
- ✅ Added loading state and disabled button during submission
- ✅ Better error messages with specific failure reasons

### 3. **Database Policies**
- ✅ Added missing INSERT policy for profiles table
- ✅ File: `supabase/add-insert-policy.sql` (ready to run)

### 4. **OAuth Error Handling**
- ✅ Added URL parameter detection for OAuth errors
- ✅ Clears error parameters from URL after showing message
- ✅ User-friendly error messages for OAuth failures

## How to Complete Setup

### Step 1: Add Database Policy (REQUIRED)

Go to your Supabase Dashboard:
1. Open SQL Editor
2. Run the file: `supabase/add-insert-policy.sql`

Or paste this directly:

```sql
CREATE POLICY "Users can insert own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);
```

**Why this is needed:** The UPSERT operation requires both UPDATE and INSERT permissions. We already have UPDATE, but INSERT was missing.

### Step 2: Configure Google OAuth (REQUIRED for OAuth login)

Go to Supabase Dashboard → Authentication → Providers → Google:

1. **Enable Google Provider**
2. **Add Credentials:**
   - Client ID: `336989725395-9fi7dvitdsvmhr64r526j08gngeaeeao.apps.googleusercontent.com`
   - Client Secret: `GOCSPY-1eaLPXZtqNal7m3C2iPwQAB7uGUu`

3. **Copy the Callback URL** shown in Supabase (looks like):
   ```
   https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback
   ```

4. **Add to Google Cloud Console:**
   - Go to: https://console.cloud.google.com/apis/credentials
   - Edit your OAuth client
   - Add the Supabase callback URL to "Authorized redirect URIs"
   - Save

### Step 3: Test the Fix

1. **Email Signup Flow:**
   ```
   1. Go to http://localhost:8000
   2. Sign up with email
   3. Verify email (check inbox)
   4. Complete profile page should load
   5. Fill in: Name, Gender, Date of Birth (18+ only)
   6. Click "Continue to Verification"
   7. Should save and proceed to camera verification
   ```

2. **Google OAuth Flow:**
   ```
   1. Go to http://localhost:8000
   2. Click "Sign in with Google"
   3. Select Google account
   4. Should redirect to profile page
   5. Complete profile as above
   ```

## What to Check in Browser Console

Good logs should look like:
```
📝 Updating user profile... {name: "John", gender: "male", date_of_birth: "2000-01-01"}
👤 Current user ID: abc123...
📅 Calculated age: 24
💾 Upserting profile: {id: "abc123...", name: "John", ...}
✅ Profile saved successfully: {id: "abc123...", ...}
```

## Common Issues & Solutions

### Issue: "Permission denied for table profiles"
**Solution:** Run the INSERT policy SQL from Step 1 above.

### Issue: OAuth error in URL
**Solution:** Google OAuth not configured. Complete Step 2 above.

### Issue: "You must be 18 years old"
**Solution:** This is correct validation. Use a date of birth that makes you 18+.

### Issue: Button does nothing, no errors
**Solution:** 
1. Open browser console (F12)
2. Look for errors in red
3. Check the detailed logs starting with emoji (📝, ✅, ❌)
4. Share the console output for debugging

## Files Changed

1. ✅ `js/profile.js` - Fixed all functions to use correct Supabase client
2. ✅ `profile.html` - Added OAuth error handling
3. ✅ `supabase/policies.sql` - Updated with INSERT policy
4. ✅ `supabase/add-insert-policy.sql` - Quick SQL to run in dashboard

## Validation Rules

The profile submission validates:
- ✅ Name: required, not empty, trimmed
- ✅ Gender: must be "male" or "female"
- ✅ Date of Birth: required, not in future
- ✅ Age: must be 18 or older (accurate calculation including month/day)
- ✅ User: must be authenticated
- ✅ Database: UPSERT handles both new and existing profiles

## Security

- ✅ Row Level Security (RLS) enabled on profiles table
- ✅ Users can only insert/update their own profile (id matches auth.uid())
- ✅ All validation happens on client and enforced by RLS
- ✅ Date validation prevents future dates
- ✅ Age validation ensures 18+ requirement

## Next Steps After Profile Works

1. Test identity verification flow (camera)
2. Test email verification for email signups
3. Test full user journey from signup → verification → dashboard
4. Consider adding profile picture upload
5. Add profile editing page

## Need Help?

If profile submission still fails:
1. ✅ Check browser console for errors
2. ✅ Verify INSERT policy was added (run SELECT query in SQL file)
3. ✅ Verify Google OAuth configured if using OAuth
4. ✅ Check Supabase logs in dashboard
5. ✅ Share console output and Supabase logs for debugging
