# Google OAuth Configuration Guide

## Your Google OAuth Credentials

**Client ID**: `336989725395-9fi7dvitdsvmhr64r526j08gngeaeeao.apps.googleusercontent.com`

**Client Secret**: `GOCSPY-1eaLPXZtqNal7m3C2iPwQAB7uGUu`

---

## Step-by-Step Configuration

### Step 1: Configure in Supabase Dashboard (5 minutes)

1. **Go to your Supabase Dashboard**
   - URL: https://supabase.com/dashboard
   - Select project: `amjwayxepayrlvsutshu`

2. **Navigate to Authentication Settings**
   - Click **Authentication** in the left sidebar
   - Click **Providers** tab

3. **Enable Google Provider**
   - Scroll down to find **Google** provider
   - Click the toggle to **Enable** it

4. **Enter Credentials**
   - **Client ID (for OAuth)**: 
     ```
     336989725395-9fi7dvitdsvmhr64r526j08gngeaeeao.apps.googleusercontent.com
     ```
   
   - **Client Secret (for OAuth)**:
     ```
     GOCSPY-1eaLPXZtqNal7m3C2iPwQAB7uGUu
     ```

5. **Configure Redirect URL**
   - Supabase will show you the callback URL
   - It should be: `https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback`
   - Copy this URL (you'll need it for Google Cloud Console)

6. **Click Save**

---

### Step 2: Update Google Cloud Console (3 minutes)

1. **Go to Google Cloud Console**
   - URL: https://console.cloud.google.com/
   - Select your project

2. **Navigate to OAuth Consent Screen**
   - APIs & Services → Credentials
   - Or click on your OAuth 2.0 Client ID

3. **Add Authorized Redirect URIs**
   
   Add these URIs to your OAuth client:
   
   ```
   https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback
   http://localhost:8000/
   http://localhost:8000/profile.html
   http://localhost:8000/dashboard.html
   ```

4. **Add Authorized JavaScript Origins** (if not already added)
   
   ```
   http://localhost:8000
   https://amjwayxepayrlvsutshu.supabase.co
   ```

5. **Click Save**

---

### Step 3: Verify Configuration (2 minutes)

1. **Go back to Supabase Dashboard**
   - Authentication → Providers → Google
   - Verify it's enabled with green toggle

2. **Check Auth URLs are set**
   - Authentication → URL Configuration
   - **Site URL**: `http://localhost:8000`
   - **Redirect URLs**: Should include:
     - `http://localhost:8000/**`
     - `http://localhost:8000/profile.html`
     - `http://localhost:8000/dashboard.html`

---

## Testing Google OAuth

### Test 1: Check Configuration (30 seconds)

Visit: http://localhost:8000/test-supabase.html

Look for:
- ✅ signInWithOAuth method exists

### Test 2: Test on Signup Page (1 minute)

1. Visit: http://localhost:8000/signup.html
2. Click **"Continue with Google"** button
3. Should redirect to Google sign-in page
4. Select your Google account
5. Grant permissions
6. Should redirect back to: http://localhost:8000/profile.html
7. Complete your profile
8. Access dashboard!

### Test 3: Test on Login Page (1 minute)

1. Visit: http://localhost:8000/login.html
2. Click **"Continue with Google"** button
3. Should sign you in immediately (if already authorized)
4. Redirect to dashboard

---

## Troubleshooting

### Error: "redirect_uri_mismatch"

**Cause**: The callback URL in Google Console doesn't match Supabase's callback URL.

**Fix**:
1. Go to Google Cloud Console
2. OAuth 2.0 Client IDs → Edit
3. Add exact URL: `https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback`
4. Save and try again

### Error: "Access blocked: This app's request is invalid"

**Cause**: OAuth consent screen not configured properly.

**Fix**:
1. Go to Google Cloud Console
2. APIs & Services → OAuth consent screen
3. Fill in required fields:
   - App name: Bliend Chat
   - User support email: your email
   - Developer contact: your email
4. Add scopes: email, profile, openid
5. Save

### Error: "Invalid OAuth client"

**Cause**: Client ID or Secret incorrect in Supabase.

**Fix**:
1. Double-check the credentials in Supabase match Google Console
2. Make sure no extra spaces or characters
3. Re-enter if needed

### Button doesn't redirect

**Cause**: JavaScript error or Supabase not configured.

**Fix**:
1. Open browser console (F12)
2. Check for errors
3. Verify: http://localhost:8000/test-connection.html shows all green
4. Try hard refresh (Cmd+Shift+R)

---

## Security Notes

### ✅ Safe to Use
- **Client ID**: Safe to expose in frontend code
- **Client Secret**: Stored securely in Supabase backend
- These credentials are configured correctly

### ⚠️ Important
- Never commit Client Secret to public repositories
- These credentials are already in Supabase (server-side)
- Frontend code doesn't need to know the secret

### 🔒 Production Checklist
When deploying to production:
1. Update Authorized JavaScript Origins in Google Console
2. Add production domain to Authorized Redirect URIs
3. Update Site URL in Supabase to production domain
4. Update redirect URLs in Supabase

---

## OAuth Flow Diagram

```
User clicks "Continue with Google"
    ↓
Browser redirects to Google sign-in
    ↓
User selects Google account
    ↓
User grants permissions
    ↓
Google redirects to Supabase callback URL:
https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback
    ↓
Supabase processes OAuth response
    ↓
Supabase redirects to your app:
http://localhost:8000/profile.html
    ↓
User completes profile (if new user)
    ↓
User accesses dashboard
```

---

## Configuration Summary

### Supabase Settings
- **Project**: amjwayxepayrlvsutshu
- **Provider**: Google (enabled)
- **Client ID**: 336989725395-9fi7dvitdsvmhr64r526j08gngeaeeao.apps.googleusercontent.com
- **Client Secret**: GOCSPY-1eaLPXZtqNal7m3C2iPwQAB7uGUu
- **Callback URL**: https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback

### Google Cloud Console Settings
- **OAuth Client Type**: Web application
- **Authorized JavaScript origins**:
  - http://localhost:8000
  - https://amjwayxepayrlvsutshu.supabase.co
- **Authorized redirect URIs**:
  - https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback
  - http://localhost:8000/
  - http://localhost:8000/profile.html
  - http://localhost:8000/dashboard.html

---

## Quick Test Commands

### Browser Console Test

```javascript
// Test if OAuth method exists
console.log(typeof window.supabaseClient.auth.signInWithOAuth);
// Expected: "function"

// Test actual OAuth call (will redirect)
await window.supabaseClient.auth.signInWithOAuth({
    provider: 'google',
    options: {
        redirectTo: window.location.origin + '/profile.html'
    }
});
// Should redirect to Google
```

---

## Next Steps

After configuring Google OAuth:

1. ✅ Configure credentials in Supabase (follow Step 1 above)
2. ✅ Update Google Cloud Console (follow Step 2 above)
3. 🧪 Test: http://localhost:8000/signup.html
4. 🧪 Click "Continue with Google"
5. 🧪 Sign in and complete profile
6. 🎉 You're done!

---

## Support

**Configuration Issues?**
- Check the callback URL matches exactly
- Verify credentials have no extra spaces
- Make sure Google provider is enabled (green toggle)

**Testing Issues?**
- Visit http://localhost:8000/test-supabase.html
- Check browser console for errors
- Verify Supabase connection is working

**Still stuck?**
- Check Google Cloud Console → Credentials
- Verify OAuth consent screen is configured
- Try with incognito/private browsing window

---

## Success Criteria

Google OAuth is working when:
- ✅ Click "Continue with Google" redirects to Google
- ✅ After sign-in, redirects back to your app
- ✅ User is authenticated in Supabase
- ✅ Profile is created automatically
- ✅ User can access dashboard

---

**You're ready to configure Google OAuth!** Follow Step 1 and Step 2 above. 🚀
