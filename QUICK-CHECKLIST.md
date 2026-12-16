# Quick Setup Checklist ✅

## Before Testing Profile Submission

### 1. Database Policy (5 minutes)
- [ ] Go to Supabase Dashboard
- [ ] Open SQL Editor
- [ ] Run: `supabase/add-insert-policy.sql`
- [ ] Verify success (should see "Success. No rows returned")

### 2. Google OAuth Setup (10 minutes)
- [ ] Go to Supabase Dashboard → Authentication → Providers → Google
- [ ] Enable Google provider
- [ ] Paste Client ID: `336989725395-9fi7dvitdsvmhr64r526j08gngeaeeao.apps.googleusercontent.com`
- [ ] Paste Client Secret: `GOCSPY-1eaLPXZtqNal7m3C2iPwQAB7uGUu`
- [ ] Save and copy the callback URL
- [ ] Go to Google Cloud Console: https://console.cloud.google.com/apis/credentials
- [ ] Edit your OAuth 2.0 Client
- [ ] Add Supabase callback URL to "Authorized redirect URIs"
- [ ] Save

## Test Profile Submission

### Email Flow Test
- [ ] Navigate to http://localhost:8000
- [ ] Click "Sign Up"
- [ ] Enter email and password
- [ ] Check email and verify
- [ ] Should redirect to profile.html
- [ ] Fill in name, gender, DOB (18+)
- [ ] Click "Continue to Verification"
- [ ] Should see success message and move to camera step

### Google OAuth Test
- [ ] Navigate to http://localhost:8000
- [ ] Click "Sign in with Google"
- [ ] Select Google account
- [ ] Should redirect to profile.html
- [ ] Fill in name, gender, DOB (18+)
- [ ] Click "Continue to Verification"
- [ ] Should see success message and move to camera step

## If Something Fails

1. **Open Browser Console (F12)**
   - Look for errors in red
   - Check detailed logs with emoji (📝, ✅, ❌)

2. **Common Issues:**
   - "Permission denied" → Run the INSERT policy SQL
   - OAuth error in URL → Complete Google OAuth setup
   - "undefined is not an object" → Clear browser cache, refresh

3. **Check Supabase Dashboard:**
   - Authentication → Users (should see your user)
   - Table Editor → profiles (check if profile exists)
   - Authentication → Logs (check for errors)

## Success Criteria

✅ No errors in browser console
✅ Profile data saved to database
✅ Redirects to camera verification step
✅ Can see profile in Supabase Dashboard → Table Editor → profiles

## Documentation

- Full details: `PROFILE-FIX-COMPLETE.md`
- OAuth setup: `GOOGLE-OAUTH-SETUP.md` or `QUICK-OAUTH-SETUP.md`
- Original fix: `SUPABASE-FIX-COMPLETE.md`
