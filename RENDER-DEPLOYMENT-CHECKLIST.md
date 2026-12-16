# Render Deployment Checklist - Bliend Chat

## Environment Variables: NONE REQUIRED ✅

You do **NOT** need to add any environment variables in the Render dashboard.

---

## Quick Summary

### Configuration Status

| Item | Status | Action Required |
|------|--------|-----------------|
| Supabase URL | ✅ Hardcoded in code | ❌ None |
| Supabase Anon Key | ✅ Hardcoded in code | ❌ None |
| Google OAuth | ✅ Configured in Supabase Dashboard | ❌ None |
| STUN Servers | ✅ Using free public servers | ❌ None |
| TURN Servers | ⚠️ Not configured (optional) | ⏭️ Add later if needed |
| Environment Variables | ✅ None used | ❌ None required |

---

## Deployment Options

### Option 1: Render Static Site (Recommended)

**Steps:**
1. Create New Static Site on Render
2. Connect your GitHub repository
3. Configure build settings:
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
4. Add rewrite rules (see section below)
5. Deploy

**Pros:**
- Free tier available
- Automatic CDN
- Fast global delivery
- No server costs

**Cons:**
- Requires manual rewrite rule configuration

---

### Option 2: Render Web Service (Alternative)

**Steps:**
1. Create New Web Service on Render
2. Connect your GitHub repository
3. Configure build settings:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Environment:** Node.js
4. Deploy

**Pros:**
- No manual rewrite configuration needed
- Express handles routing automatically
- PORT environment variable auto-set by Render

**Cons:**
- Not free (uses compute resources)
- Slower than CDN static serving

---

## Rewrite Rules (Static Site Only)

If deploying as Static Site, add these rewrites in Render dashboard:

### Required Rewrites

```
/                     /index.html           200
/login                /login.html           200
/signup               /signup.html          200
/dashboard            /dashboard.html       200
/profile              /profile.html         200
/video-chat           /video-chat.html      200
/verification         /verification.html    200
/forgot-password      /forgot-password.html 200
/privacy              /privacy.html         200
/terms                /terms.html           200
/guidelines           /guidelines.html      200
/admin                /admin/index.html     200
/*                    /404.html             404
```

**How to add in Render:**
1. Go to your Static Site dashboard
2. Click "Redirects/Rewrites"
3. Add each rule as shown above
4. Save changes

---

## Environment Variables Reference

### Variables to Add: **NONE** ✅

**Render Dashboard > Environment > Environment Variables:**

```
(Leave empty - no variables required)
```

### Why No Variables Needed?

1. **Supabase credentials** are hardcoded in `public/js/supabase.js`
2. **PORT** is auto-set by Render (for Web Service only)
3. **Google OAuth** is configured in Supabase Dashboard
4. **STUN servers** are hardcoded (using free Google STUN)

---

## Post-Deployment Configuration

### 1. Update Supabase OAuth Redirect URLs

**If using Google OAuth:**

1. Go to Supabase Dashboard
2. Navigate to: Authentication > URL Configuration
3. Update **Site URL:** `https://your-app-name.onrender.com`
4. Update **Redirect URLs:**
   - Add: `https://your-app-name.onrender.com/**`
   - Add: `https://your-app-name.onrender.com/profile`

### 2. Update Google OAuth Redirect URIs

**In Google Cloud Console:**

1. Go to: APIs & Services > Credentials
2. Edit your OAuth 2.0 Client ID
3. Under "Authorized redirect URIs", add:
   - `https://<your-supabase-project>.supabase.co/auth/v1/callback`
4. Save changes

### 3. Test Deployment

**Test these URLs:**
- `https://your-app-name.onrender.com/`
- `https://your-app-name.onrender.com/login`
- `https://your-app-name.onrender.com/dashboard`
- `https://your-app-name.onrender.com/video-chat`

**Verify:**
- [ ] Pages load without 404 errors
- [ ] Clean URLs work (no `.html` extensions)
- [ ] Browser refresh works on all pages
- [ ] JavaScript files load (check DevTools Network tab)
- [ ] CSS loads correctly
- [ ] Logo appears
- [ ] Can sign up / log in
- [ ] Google OAuth works (if configured)
- [ ] Video chat connects

---

## Security Verification

### ✅ Already Verified

- [x] No service_role key exposed
- [x] Only anon key in frontend (safe)
- [x] Supabase protected by RLS
- [x] No database passwords in code
- [x] No API secrets exposed

**Status:** ✅ Production-ready security

---

## Troubleshooting

### Issue: "Supabase not configured" error

**Cause:** JavaScript files not loading

**Fix:**
1. Check Network tab in DevTools
2. Verify `/js/supabase.js` returns 200
3. If 404, verify build included `public/js/` folder
4. Rebuild: `npm run build`

### Issue: Clean URLs return 404

**Static Site:**
- Add rewrite rules in Render dashboard (see above)

**Web Service:**
- Verify Start Command is `npm start`
- Check server.js is included in build

### Issue: Google OAuth fails

**Fix:**
1. Update redirect URLs in Supabase Dashboard
2. Update authorized redirect URIs in Google Cloud Console
3. Use HTTPS URLs (not HTTP)

---

## Build Verification (Before Deployment)

Run locally to verify build:

```bash
# 1. Clean build
npm run build

# 2. Check dist folder
ls -la dist/
# Should contain: HTML files, js/, css/, logo.png

# 3. Test production server
npm start

# 4. Verify routes
curl http://localhost:8000/login
curl http://localhost:8000/js/supabase.js

# 5. Run automated test
./test-javascript-loading.sh
```

**Expected output:**
```
✅ All JavaScript files → 200
✅ All CSS files → 200
✅ All pages → 200
✅ Supabase credentials found
```

---

## Deployment Commands

### Manual Deploy (Local)

```bash
# Build
npm run build

# Test locally
npm start

# Open browser
open http://localhost:8000
```

### Render Auto-Deploy

**On git push to main/master:**
1. Render detects changes
2. Runs: `npm install && npm run build`
3. For Static Site: Publishes `dist/` folder
4. For Web Service: Runs `npm start`

---

## Cost Estimate

### Static Site
- **Free Tier:** Available
- **Paid:** $1/month for custom domain
- **Bandwidth:** 100GB/month free

### Web Service
- **Free Tier:** 750 hours/month (single instance)
- **Paid:** $7/month minimum
- **Bandwidth:** Unlimited

**Recommendation:** Use Static Site for cost savings

---

## DNS Configuration (Custom Domain)

**After deployment works with `.onrender.com` domain:**

1. **In Render:**
   - Go to Settings > Custom Domain
   - Add your domain: `bliendchat.com`
   - Copy CNAME/A record details

2. **In DNS Provider:**
   - Add CNAME record: `www` → `your-app.onrender.com`
   - Or A record: `@` → Render IP address

3. **Update Supabase:**
   - Update Site URL to your custom domain
   - Update redirect URLs

---

## Checklist Summary

### Pre-Deployment ✅

- [x] Build succeeds locally
- [x] All JavaScript files in `dist/js/`
- [x] All CSS files in `dist/css/`
- [x] Test server works: `npm start`
- [x] No environment variables needed
- [x] Security verified (no secrets exposed)

### During Deployment

- [ ] Create Render account
- [ ] Connect GitHub repository
- [ ] Configure build command
- [ ] Add rewrite rules (Static Site only)
- [ ] Deploy

### Post-Deployment

- [ ] Test all clean URLs
- [ ] Update Supabase redirect URLs
- [ ] Update Google OAuth URLs (if using)
- [ ] Test authentication flow
- [ ] Test video chat
- [ ] Monitor for errors

---

## Support Resources

**Documentation:**
- `ENVIRONMENT-VARIABLES-REPORT.md` - Full environment analysis
- `CLEAN-URLS-COMPLETE.md` - Clean URLs implementation
- `JAVASCRIPT-FIX-COMPLETE.md` - JavaScript loading fix
- `FIX-SUMMARY.md` - Overall fix summary

**Test Scripts:**
- `./test-routes.sh` - Test all clean URLs
- `./test-javascript-loading.sh` - Test JavaScript files

---

## Final Notes

✅ **No environment variables required**
✅ **All configuration hardcoded (intentional)**
✅ **Production-ready security**
✅ **Ready to deploy as-is**

**Next step:** Create Render account and deploy using Option 1 (Static Site) or Option 2 (Web Service).
