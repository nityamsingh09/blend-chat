# ⚡ Quick Google OAuth Setup (10 minutes)

## Your Credentials

**Client ID**: 
```
336989725395-9fi7dvitdsvmhr64r526j08gngeaeeao.apps.googleusercontent.com
```

**Client Secret**:
```
GOCSPY-1eaLPXZtqNal7m3C2iPwQAB7uGUu
```

---

## 🎯 Configuration Steps

### ☐ Step 1: Supabase Dashboard (5 min)

1. Go to: https://supabase.com/dashboard
2. Select project: `amjwayxepayrlvsutshu`
3. Click: **Authentication** → **Providers**
4. Find **Google** and toggle it **ON** (green)
5. Paste Client ID in the field
6. Paste Client Secret in the field
7. Click **Save**

✅ **Checkpoint**: Google provider should show as enabled

---

### ☐ Step 2: Google Cloud Console (5 min)

1. Go to: https://console.cloud.google.com/
2. Navigate to: **APIs & Services** → **Credentials**
3. Click on your OAuth 2.0 Client ID
4. Under **Authorized redirect URIs**, add:
   ```
   https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback
   ```
5. Under **Authorized JavaScript origins** (if needed), add:
   ```
   http://localhost:8000
   ```
6. Click **Save**

✅ **Checkpoint**: Redirect URI should be saved in Google Console

---

### ☐ Step 3: Test It! (2 min)

1. Visit: http://localhost:8000/signup.html
2. Click **"Continue with Google"**
3. Should redirect to Google sign-in
4. Select your account
5. Grant permissions
6. Should redirect back to your app
7. Complete profile if new user

✅ **Success**: You're logged in via Google!

---

## 🧪 Quick Test

**Before configuring**:
```
Visit: http://localhost:8000/signup.html
Click: "Continue with Google"
Result: Shows error or doesn't work
```

**After configuring**:
```
Visit: http://localhost:8000/signup.html
Click: "Continue with Google"
Result: Redirects to Google sign-in ✅
```

---

## 🔧 If Something Goes Wrong

### Error: "redirect_uri_mismatch"
**Fix**: Make sure this exact URL is in Google Console:
```
https://amjwayxepayrlvsutshu.supabase.co/auth/v1/callback
```

### Error: "Invalid OAuth client"
**Fix**: 
- Double-check Client ID and Secret in Supabase
- Make sure no extra spaces
- Re-enter credentials

### Button doesn't do anything
**Fix**:
1. Open browser console (F12)
2. Check for JavaScript errors
3. Visit: http://localhost:8000/test-connection.html
4. Verify connection is working

---

## 📋 Checklist

Before testing:
- [ ] Supabase credentials configured ✅ (already done)
- [ ] Google provider enabled in Supabase
- [ ] Client ID and Secret entered
- [ ] Callback URL added to Google Console
- [ ] JavaScript origin added to Google Console

---

## 🎉 That's It!

After completing Step 1 and Step 2:
- Google OAuth will work
- Users can sign up with one click
- No email verification needed for Google users
- Automatic account creation

**Time needed**: ~10 minutes total

**See detailed guide**: GOOGLE-OAUTH-SETUP.md

---

Ready to configure? Start with **Step 1** above! 🚀
