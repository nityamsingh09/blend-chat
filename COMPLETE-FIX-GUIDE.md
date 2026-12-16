# Complete Fix Guide - Bliend Chat Profile & Verification

This document provides a complete solution to all identified bugs in the signup, profile completion, and verification workflow.

## 🐛 Root Causes Identified

### 1. **Permission Denied Error**
**Root Cause:** The `handle_new_user()` trigger was creating empty profile records with:
- Empty name (`''`)
- Empty gender (`''`)  
- `date_of_birth = CURRENT_DATE` (today's date, not the user's actual birth date)

This violated the database constraints when users tried to UPDATE the profile:
- The age check constraint requires `date_of_birth <= CURRENT_DATE - 18 years`
- Empty strings didn't satisfy the gender CHECK constraint properly

**Solution:** Remove the trigger and use UPSERT during profile completion instead.

### 2. **OAuth Callback Not Handled**
**Root Cause:** After Google OAuth redirect, the session wasn't being properly restored from the URL hash fragment.

**Solution:** Enhanced `handleAuthCallback()` to properly extract and restore the session from OAuth URL parameters.

### 3. **Form Data Disappearing**
**Root Cause:** No form state management. When errors occurred or during navigation, form values were lost.

**Solution:** Implemented `saveFormState()` and `restoreFormState()` with sessionStorage persistence.

### 4. **Chrome vs Brave Inconsistency**
**Root Cause:** Different browser privacy settings affecting OAuth redirects and session storage.

**Solution:** More robust session restoration logic that handles both query params and hash fragments.

### 5. **No Verification Page**
**Root Cause:** The app jumped directly from profile completion to dashboard, skipping proper verification status display.

**Solution:** Created a dedicated `verification.html` page showing email, profile, and identity verification status.

---

## 📋 Required Database Changes

### Step 1: Fix RLS Policies

Run this in your Supabase SQL Editor:

```sql
-- File: supabase/fix-rls-policies.sql
```

This script:
- ✅ Drops existing policies safely (no duplicates)
- ✅ Creates proper INSERT policy for authenticated users
- ✅ Creates proper UPDATE policy for authenticated users
- ✅ Prevents users from modifying `account_status` and `suspension_count`
- ✅ Allows admins full control

**Expected Result:** 7 policies on the `profiles` table.

### Step 2: Remove Problematic Trigger

Run this in your Supabase SQL Editor:

```sql
-- File: supabase/fix-profile-trigger.sql
```

This script:
- ✅ Removes the `handle_new_user()` trigger that was creating invalid profiles
- ✅ Cleans up any existing empty/invalid profiles
- ✅ Future profiles will be created via UPSERT during profile completion

**Expected Result:** Trigger removed, cleanup message showing deleted invalid profiles.

### Step 3: Verify Changes

```sql
-- Check policies
SELECT policyname, cmd 
FROM pg_policies 
WHERE tablename = 'profiles' 
ORDER BY policyname;

-- Check for invalid profiles
SELECT id, name, gender, date_of_birth, is_profile_complete
FROM profiles
WHERE is_profile_complete = false;

-- Should see: 7 policies, no invalid profiles
```

---

## 🔧 Code Changes Made

### 1. **Created verification.html**
- New page showing verification status
- Displays email verification, profile completion, and identity verification steps
- Auto-refreshes every 30 seconds
- Clear call-to-action based on verification state

### 2. **Fixed profile.html**
**Changes:**
- ✅ Added form state management with sessionStorage
- ✅ Enhanced OAuth error handling (checks both query params and hash)
- ✅ Better session restoration from OAuth callback
- ✅ Prevents double submission with `isSubmitting` flag
- ✅ Saves form data on every input/change event
- ✅ Redirects to verification page instead of camera step
- ✅ Comprehensive console logging for debugging
- ✅ Handles all edge cases (no session, OAuth errors, existing profiles)

### 3. **Enhanced auth.js**
**Changes:**
- ✅ `handleAuthCallback()` now properly handles OAuth redirects
- ✅ Checks both URL query params and hash fragments
- ✅ Returns detailed status about callback success/failure
- ✅ Better error messages

### 4. **profile.js** (Already Fixed)
- ✅ Uses UPSERT instead of UPDATE
- ✅ Proper age validation (18+)
- ✅ Handles both new profiles and updates
- ✅ Detailed error messages

---

## 🧪 Testing Instructions

### Test 1: Email Signup → Profile → Verification

1. **Clear browser storage:**
   ```
   Chrome/Brave: DevTools → Application → Clear site data
   ```

2. **Sign up with email:**
   - Go to http://localhost:8000/signup.html
   - Use a real email address
   - Password: at least 8 chars, 1 uppercase, 1 lowercase, 1 number
   - Should see "Verification email sent"

3. **Verify email:**
   - Check your inbox
   - Click the verification link
   - Should redirect to profile.html

4. **Complete profile:**
   - Fill in name (required, non-empty)
   - Select gender (male/female)
   - Enter date of birth (must be 18+ years old)
   - Click "Continue to Verification"
   - Should see "Profile saved successfully!"
   - Should redirect to verification.html after 1.5 seconds

5. **Check verification status:**
   - Should show:
     - ✅ Email Verification: Complete
     - ✅ Profile Completion: Complete
     - ⏳ Identity Verification: Pending
   - Should show "Go to Dashboard (Limited Access)" button

6. **Check database:**
   ```sql
   SELECT id, name, gender, date_of_birth, is_profile_complete, account_status
   FROM profiles
   ORDER BY created_at DESC
   LIMIT 1;
   ```
   - Should show your profile with `is_profile_complete = true`

### Test 2: Google OAuth → Profile → Verification

**Prerequisites:**
- Google OAuth must be configured in Supabase Dashboard
- See `GOOGLE-OAUTH-SETUP.md` for setup instructions

1. **Clear browser storage**

2. **Sign in with Google:**
   - Go to http://localhost:8000/login.html
   - Click "Sign in with Google"
   - Select Google account
   - Grant permissions

3. **Should redirect to profile.html:**
   - If OAuth error appears in URL:
     - Error message should be displayed
     - Form should still be usable
     - Follow instructions to configure OAuth properly
   - If successful:
     - Name should be pre-filled from email
     - Form should be ready to complete

4. **Complete profile and verify** (same as Test 1 steps 4-6)

### Test 3: Under-18 Rejection

1. **Go to profile.html** (must be logged in)

2. **Fill form with under-18 date:**
   - Name: Test User
   - Gender: Male
   - DOB: (Any date less than 18 years ago)
   - Click "Continue to Verification"

3. **Expected:**
   - Error message: "You must be at least 18 years old to use Bliend Chat. Your age: XX"
   - Form data should NOT be cleared
   - Button should be re-enabled
   - Should NOT navigate away

### Test 4: Form State Persistence

1. **Go to profile.html** (must be logged in)

2. **Fill form partially:**
   - Name: John Doe
   - Gender: Male
   - DOB: (leave empty)

3. **Refresh page:**
   - Name and Gender should still be filled
   - DOB remains empty

4. **Complete form and submit:**
   - Fill DOB
   - Submit
   - Should save successfully

### Test 5: Chrome vs Brave Consistency

1. **Test in Chrome:**
   - Complete signup → profile → verification flow
   - Note: session should persist, no errors

2. **Test in Brave:**
   - Complete same flow
   - Should work identically to Chrome
   - If Brave has stricter privacy settings, OAuth might need adjustment

### Test 6: Page Refresh After Profile Complete

1. **Complete profile successfully**

2. **Refresh profile.html:**
   - Should check existing profile
   - Should see: "Profile already complete"
   - Should redirect to verification.html

3. **Go directly to dashboard.html:**
   - Should check profile completeness
   - Should allow access (profile is complete)

---

## 🔍 Debugging with Browser Console

All pages now have comprehensive console logging. Open DevTools (F12) and check the Console tab.

### Profile Page Logs

**Good flow:**
```
🚀 Profile page initializing...
🔐 Checking authentication state...
✅ Session restored from OAuth callback: user@example.com
👤 Current user: user@example.com
📋 Checking existing profile...
📝 No profile found, will create new one
📝 Pre-filled name from email: User
📅 Max date set to: 2006-12-12
✅ Profile page initialization complete

[User fills form and clicks submit]

📋 Form submission: {name: "John Doe", gender: "male", dob: "2000-01-01"}
🚀 Calling ProfileHelper.updateUserProfile...
📝 Updating user profile... {name: "John Doe", ...}
👤 Current user ID: abc-123-def
📅 Calculated age: 24
💾 Upserting profile: {id: "abc-123-def", ...}
✅ Profile saved successfully: {id: "abc-123-def", ...}
📬 Profile update result: {success: true, ...}
✅ Profile complete, redirecting to verification page...
```

**Permission denied error:**
```
❌ Database error: {code: "42501", message: "new row violates row-level security policy"}
```
**Fix:** Run `supabase/fix-rls-policies.sql`

**Age validation error:**
```
📅 Calculated age: 16
❌ You must be at least 18 years old to use Bliend Chat. Your age: 16
```
**Fix:** This is correct - user must be 18+

**OAuth error:**
```
❌ OAuth error detected: {oauthError: "server_error", errorCode: "unexpected_failure", ...}
```
**Fix:** Configure Google OAuth in Supabase Dashboard (see GOOGLE-OAUTH-SETUP.md)

---

## 📊 Verification Page Status

The verification page (`verification.html`) shows three verification steps:

### 1. Email Verification
- **Complete (✅):** Email verified via link
- **Pending (⏳):** User hasn't clicked email link yet
- **Action:** "Please check your email and click the verification link"

### 2. Profile Completion  
- **Complete (✅):** Profile filled and saved
- **Incomplete (❌):** Profile not filled yet
- **Action:** "Complete Profile" button → redirects to profile.html

### 3. Identity Verification
- **Complete (✅):** Admin approved (account_status = 'active')
- **Pending (⏳):** Awaiting admin review (account_status = 'active' by default)
- **Suspended (❌):** Account suspended/banned
- **Action:** 
  - If complete: "Go to Dashboard" button
  - If pending: "Refresh Status" + "Go to Dashboard (Limited Access)"
  - If suspended: "Contact Support" button

**Note:** Identity verification is currently pending by default. For production, you should:
1. Set new accounts to `account_status = 'pending_verification'` by default
2. Build an admin panel to review and approve accounts
3. Send email notifications when accounts are approved/rejected

For now, all new accounts have `account_status = 'active'` and can access the dashboard immediately.

---

## 🔐 Google OAuth Configuration

If you see OAuth errors, you need to configure Google OAuth in Supabase:

**Quick steps:**
1. Go to Supabase Dashboard → Authentication → Providers → Google
2. Enable Google provider
3. Add your credentials:
   - Client ID: `336989725395-9fi7dvitdsvmhr64r526j08gngeaeeao.apps.googleusercontent.com`
   - Client Secret: `GOCSPY-1eaLPXZtqNal7m3C2iPwQAB7uGUu`
4. Copy the callback URL shown (e.g., `https://[PROJECT].supabase.co/auth/v1/callback`)
5. Go to Google Cloud Console → Credentials → Edit OAuth client
6. Add Supabase callback URL to "Authorized redirect URIs"
7. Save

**Detailed instructions:** See `GOOGLE-OAUTH-SETUP.md` or `QUICK-OAUTH-SETUP.md`

---

## ✅ Success Criteria

After applying all fixes, you should have:

- ✅ Email signup works without permission denied errors
- ✅ Google OAuth login works (after configuration)
- ✅ Profile form preserves data during errors
- ✅ Age validation correctly rejects under-18 users
- ✅ Profile saves successfully to database
- ✅ Proper navigation: signup → verify email → profile → verification → dashboard
- ✅ Chrome and Brave behave consistently
- ✅ Clear error messages for all failure cases
- ✅ Verification page shows all steps clearly

---

## 📁 Changed Files

### New Files:
1. `verification.html` - Verification status page
2. `supabase/fix-rls-policies.sql` - RLS policy fixes
3. `supabase/fix-profile-trigger.sql` - Remove problematic trigger
4. `COMPLETE-FIX-GUIDE.md` - This document

### Modified Files:
1. `profile.html` - Enhanced with state management, OAuth handling, logging
2. `js/auth.js` - Better OAuth callback handling
3. `js/profile.js` - Already fixed in previous iteration (UPSERT, validation)

### Unchanged (Working Correctly):
- `js/supabase.js`
- `signup.html`
- `login.html`
- `dashboard.html`

---

## 🚨 Important Notes

1. **Do NOT disable RLS** - The fixes maintain security while enabling functionality

2. **sessionStorage usage** - Form data is stored in `sessionStorage` to prevent data loss during errors/refresh. This is cleared after successful submission.

3. **Verification flow** - Current flow is:
   ```
   Signup → Email Verification → Profile Completion → Verification Status → Dashboard
   ```

4. **Admin approval** - For production, implement admin review:
   - Change default `account_status` to `'pending_verification'`
   - Build admin panel to approve/reject
   - Update verification.html to handle pending status

5. **Camera verification** - Currently removed from profile flow. The camera verification step (step 2) can be re-enabled or moved to a separate identity verification page managed by admins.

---

## 🆘 Still Having Issues?

1. **Check browser console** - Look for errors with ❌ emoji
2. **Check Supabase logs** - Dashboard → Logs → Check for auth/database errors
3. **Verify database changes** - Run the verification queries above
4. **Clear browser data** - Hard refresh (Cmd+Shift+R / Ctrl+Shift+F5)
5. **Check OAuth setup** - Ensure Google OAuth is configured if using OAuth

**Still stuck?** Provide:
- Browser console logs (copy entire output)
- Supabase error logs
- Which test scenario is failing
- Any error messages shown to user
