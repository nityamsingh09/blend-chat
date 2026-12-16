# Google OAuth Setup (Optional)

## Current Status

✅ **Email/Password Authentication: WORKING**  
⚠️ **Google OAuth: NOT CONFIGURED** (optional feature)

---

## Important Note

**You can skip Google OAuth entirely.** The application works perfectly with email/password authentication. Google OAuth is an optional convenience feature for users.

---

## What's Happening Now

When users click "Continue with Google" button:
1. Supabase attempts to redirect to Google OAuth
2. Google OAuth is not configured in your Supabase dashboard
3. OAuth fails and returns error
4. User is redirected back with error message
5. Application shows: "Google OAuth is not configured. Please use email/password signup instead."

**This is correct behavior** - the error is being handled properly.

---

## Option 1: Keep Using Email/Password Only (RECOMMENDED)

**No configuration needed!** Just tell users to:
- Use the email/password signup form instead of Google button
- Or optionally hide/disable the Google buttons

### Hide Google OAuth Buttons (Optional)

If you want to completely remove Google sign-in options:

**Edit `login.html` (around line 20):**
```html
<!-- Comment out or delete this button -->
<!--
<button id="googleSignIn" class="btn btn-google">
    <span class="google-icon">G</span>
    Continue with Google
</button>
<div class="divider"><span>or</span></div>
-->
```

**Edit `signup.html` (around line 20):**
```html
<!-- Comment out or delete this button -->
<!--
<button id="googleSignUp" class="btn btn-google">
    <span class="google-icon">G</span>
    Continue with Google
</button>
<div class="divider"><span>or</span></div>
-->
```

---

## Option 2: Configure Google OAuth (Optional)

If you want to enable Google sign-in, follow these steps:

### Step 1: Create Google OAuth Credentials

1. Go to: https://console.cloud.google.com/
2. Create a new project or select existing one
3. Navigate to: **APIs & Services** → **Credentials**
4. Click: **Create Credentials** → **OAuth client ID**
5. Application type: **Web application**
6. Name: "Stranger Connect"

**Authorized JavaScript origins:**
```
http://localhost:8000
https://amjwayxepayrlvsutshu.supabase.co
```

**Authorized redirect URIs:**
```
https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback
http://localhost:8000
```

7. Click **Create**
8. Copy **Client ID** and **Client Secret**

### Step 2: Configure Supabase

1. Open: https://amjwayxepayrlvsutshu.supabase.co
2. Go to: **Authentication** → **Providers** (left sidebar)
3. Find: **Google**
4. Toggle: **Enable**
5. Paste:
   - **Client ID**: (from Step 1)
   - **Client Secret**: (from Step 1)
6. Click: **Save**

### Step 3: Update Redirect URLs in Google Console

After saving in Supabase, copy the **Callback URL (for OAuth)** shown in Supabase.

It will look like:
```
https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback
```

Go back to Google Cloud Console and ensure this exact URL is in **Authorized redirect URIs**.

### Step 4: Test Google OAuth

1. Clear browser cache
2. Go to: http://localhost:8000/signup.html
3. Click: "Continue with Google"
4. Should redirect to Google sign-in
5. After signing in with Google, should redirect back to your app
6. Should automatically create profile and proceed to profile completion

---

## Troubleshooting Google OAuth

### Error: "redirect_uri_mismatch"

**Cause:** Redirect URI in Google Console doesn't match Supabase callback URL

**Fix:**
1. Check Supabase: Authentication → Providers → Google → Callback URL
2. Copy exact URL
3. Add to Google Console: Authorized redirect URIs

### Error: "unauthorized_client"

**Cause:** OAuth consent screen not configured

**Fix:**
1. Go to Google Console: APIs & Services → OAuth consent screen
2. Configure consent screen
3. Add test users (your email)
4. Save and try again

### Error: "invalid_client"

**Cause:** Client ID or Secret incorrect

**Fix:**
1. Double-check Client ID and Secret in Supabase match Google Console
2. No extra spaces or characters
3. Re-save in Supabase

---

## Current Error Handling (Already Implemented)

The application now handles OAuth errors gracefully:

**On profile.html:**
- Detects OAuth error in URL
- Shows user-friendly message: "Google OAuth is not configured. Please use email signup instead."
- Redirects to signup page after 3 seconds

**On login.html:**
- Detects OAuth error
- Shows: "Google OAuth is not configured. Please use email/password login instead."
- Allows user to use email/password form

**On signup.html:**
- Detects OAuth error
- Shows: "Google OAuth is not configured. Please use email/password signup instead."
- Allows user to use email/password form

---

## Recommendation

**For development/testing:** Use email/password authentication only  
**For production:** Configure Google OAuth for better user experience (optional)

**Current state:** Application works perfectly without Google OAuth

---

## Summary

✅ **Fixed:** OAuth error handling improved  
✅ **Working:** Email/password authentication  
⚠️ **Optional:** Google OAuth configuration  
✅ **User Experience:** Clear error messages guide users to email signup  

**Action Required:** None - application is fully functional  
**Optional Action:** Configure Google OAuth using steps above

---

**Last Updated:** January 26, 2025  
**Status:** OAuth errors handled gracefully, app fully functional
