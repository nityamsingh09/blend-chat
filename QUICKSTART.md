# Quick Start Guide - Bliend Chat

Get Bliend Chat running in 15 minutes!

## Prerequisites
- Supabase account (free tier is fine)
- Local web server (Python, Node, or PHP)

## Step 1: Create Supabase Project (5 minutes)

1. Go to https://supabase.com and sign up/login
2. Click "New Project"
3. Fill in project details:
   - Name: `bliend-chat`
   - Database Password: (choose a strong password)
   - Region: (closest to you)
4. Wait for project to be ready (~2 minutes)

## Step 2: Set Up Database (3 minutes)

1. In Supabase Dashboard, go to **SQL Editor**
2. Open `supabase/schema.sql` from this project
3. Copy all contents and paste into SQL Editor
4. Click **Run** (wait for success)
5. Open `supabase/policies.sql`
6. Copy all contents and paste into SQL Editor
7. Click **Run** (wait for success)

**Verification**: Go to Table Editor, you should see 8 tables.

## Step 3: Configure Application (2 minutes)

1. In Supabase Dashboard, go to **Settings** → **API**
2. Copy these values:
   - **Project URL** (e.g., `https://xxxxx.supabase.co`)
   - **anon public** key (the long string)
3. Open `js/supabase.js` in a text editor
4. Replace:
   ```javascript
   const SUPABASE_URL = 'YOUR_SUPABASE_URL';
   const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
   ```
   with your actual values:
   ```javascript
   const SUPABASE_URL = 'https://xxxxx.supabase.co';
   const SUPABASE_ANON_KEY = 'eyJhbGc...your-actual-key';
   ```
5. Save the file

## Step 4: Configure Authentication (3 minutes)

1. In Supabase Dashboard, go to **Authentication** → **URL Configuration**
2. Set **Site URL** to: `http://localhost:8000`
3. Add **Redirect URLs**:
   - `http://localhost:8000/**`
   - `http://localhost:8000/profile.html`
4. Click **Save**

5. Go to **Authentication** → **Providers**
6. Enable **Email** provider (should already be enabled)
7. (Optional) Configure Google OAuth:
   - Follow instructions in README.md
   - Skip for now if you want to test quickly

## Step 5: Start Local Server (1 minute)

Choose one method:

### Python 3 (easiest)
```bash
cd "/path/to/Bliend Chat"
python3 -m http.server 8000
```

### Node.js http-server
```bash
cd "/path/to/Bliend Chat"
npx http-server -p 8000
```

### PHP
```bash
cd "/path/to/Bliend Chat"
php -S localhost:8000
```

## Step 6: Test the Application (5 minutes)

1. **Open Browser**: Go to http://localhost:8000

2. **Sign Up**:
   - Click "Sign Up"
   - Enter email and password
   - Click "Create Account"
   - Check your email for verification link
   - Click the verification link

3. **Complete Profile**:
   - Enter your name
   - Select gender
   - Enter date of birth (must be 18+)
   - Click "Continue to Verification"
   - Allow camera access or click "Skip for Now"
   - Click "Go to Dashboard"

4. **Dashboard**:
   - You should see the dashboard
   - Click "Start Matching"

5. **Video Chat Page**:
   - You'll see "Searching..."
   - Since you're the only user, it will keep searching
   - **To test matching**: Open another browser or incognito window and repeat steps 2-4
   - When both users are searching, they should match!

## Step 7: Create Admin Account (2 minutes)

1. After creating your first user account, go to Supabase Dashboard
2. Go to **Authentication** → **Users**
3. Find your user and copy the **ID** (UUID)
4. Go to **SQL Editor**
5. Run this SQL (replace with your user ID):
   ```sql
   INSERT INTO admin_roles (user_id, role)
   VALUES ('your-user-id-here', 'super_admin');
   ```
6. Now you can access http://localhost:8000/admin/

## Troubleshooting

### "No Supabase URL configured"
- Check that you updated `js/supabase.js` with your actual URL and key
- Make sure you saved the file
- Clear browser cache and reload

### Email not received
- Check spam folder
- Verify email provider is enabled in Supabase
- Try with a different email address
- Check Supabase logs: Authentication → Logs

### Camera not working
- Make sure you're using HTTPS or localhost
- Allow camera permissions in browser
- Try a different browser
- For now, just click "Skip" to test other features

### Video matching not connecting
- Need two users online simultaneously
- Use two different browsers or devices
- Both must have completed profiles
- Check browser console for errors

### Can't access admin dashboard
- Make sure you ran the SQL to add admin role
- Check that the user ID is correct
- Verify RLS policies were applied from `policies.sql`

## Next Steps

✅ **Working locally?** Great! Now:
1. Test all features thoroughly
2. Read README.md for complete documentation
3. Configure TURN servers for production
4. Customize legal pages (terms, privacy, guidelines)
5. Follow DEPLOYMENT.md to go live

✅ **Ready for Production?**
1. Get a domain name
2. Set up HTTPS hosting (Cloudflare Pages, Netlify, etc.)
3. Configure TURN servers (Twilio, Xirsys, or self-hosted)
4. Update Supabase URLs and authentication settings
5. Test thoroughly across different networks
6. Set up monitoring
7. Launch!

## Quick Reference

### Important Files
- `js/supabase.js` - Configuration (edit this first!)
- `supabase/schema.sql` - Database structure
- `supabase/policies.sql` - Security policies
- `README.md` - Complete documentation
- `DEPLOYMENT.md` - Production deployment guide

### Important URLs (Local)
- Main site: http://localhost:8000
- Dashboard: http://localhost:8000/dashboard.html
- Video chat: http://localhost:8000/video-chat.html
- Admin: http://localhost:8000/admin/

### Supabase Dashboard Sections
- **SQL Editor** - Run database queries
- **Table Editor** - View data
- **Authentication** - User management, settings
- **Storage** - File uploads (not used yet)
- **API Docs** - Auto-generated API docs

## Need Help?

- 📖 Read README.md for detailed setup
- ✅ Follow SETUP-CHECKLIST.md for verification
- 🚀 Check DEPLOYMENT.md for going live
- 📋 Review PROJECT-SUMMARY.md for overview

## Common First-Time Issues

1. **Forgot to run SQL scripts** → No tables will exist
2. **Didn't update supabase.js** → "Not configured" error
3. **Wrong Supabase key** → Make sure you use the **anon** key, not service_role
4. **No redirect URLs** → OAuth and email verification won't work
5. **Browser cache** → Clear cache if changes aren't reflected

---

**You're all set!** You now have a working random video chat platform running locally. 🎉
