# How to Run Bliend Chat - Step by Step Guide

## ✅ Server is Running!

Your development server is now running at:
```
http://localhost:8000
```

---

## 🚀 Quick Start (3 Steps)

### Step 1: Test the Connection Page (1 minute)

1. **Open your browser** (Chrome, Brave, Safari, or Firefox)

2. **Go to:**
   ```
   http://localhost:8000/test-connection.html
   ```

3. **What you'll see:**
   - Page will automatically run 3 tests
   - You should see mostly green ✅ results
   - Some warnings ⚠️ are expected (like "not logged in")

4. **What it means:**
   - ✅ Green = Working correctly
   - ⚠️ Yellow = Information (not an error)
   - ❌ Red = Needs fixing

**Expected Result (before login):**
```
✅ Supabase API Connection Successful
⚠️ Authentication Status: NOT LOGGED IN
✅ Database and RLS Working Correctly
```

This is **CORRECT** - the yellow warning is just telling you you're not logged in yet.

---

### Step 2: Set Up Database (5 minutes)

**You need to run SQL scripts in Supabase Dashboard:**

1. **Open Supabase SQL Editor:**
   - Go to: https://supabase.com/dashboard/project/amjwayxepayrlvsutshu/sql
   - Or: Supabase Dashboard → SQL Editor

2. **Run these scripts in order:**

   **Script 1: Check if schema exists**
   ```sql
   -- Check if profiles table exists
   SELECT table_name 
   FROM information_schema.tables 
   WHERE table_schema = 'public' 
   AND table_name = 'profiles';
   ```
   
   - If it returns nothing → Run `supabase/schema.sql`
   - If it shows "profiles" → Skip to Script 2

   **Script 2: Fix RLS Policies**
   ```sql
   -- Copy and paste the entire contents of:
   -- supabase/fix-rls-policies.sql
   ```
   
   Location: `/Users/nityam/Downloads/Bliend Chat/supabase/fix-rls-policies.sql`
   
   - Open the file in a text editor
   - Copy all contents
   - Paste into Supabase SQL Editor
   - Click "Run"

   **Script 3: Fix Profile Trigger**
   ```sql
   -- Copy and paste the entire contents of:
   -- supabase/fix-profile-trigger.sql
   ```
   
   Location: `/Users/nityam/Downloads/Bliend Chat/supabase/fix-profile-trigger.sql`
   
   - Open the file
   - Copy all contents
   - Paste into SQL Editor
   - Click "Run"

3. **Verify it worked:**
   ```sql
   -- Check policies were created
   SELECT policyname, cmd 
   FROM pg_policies 
   WHERE tablename = 'profiles'
   ORDER BY policyname;
   ```
   
   Should return 7 policies.

---

### Step 3: Test the Application (5 minutes)

#### Option A: Test Without Logging In

1. **Go to test page:**
   ```
   http://localhost:8000/test-connection.html
   ```

2. **Click "Run All Tests"**

3. **Should see:**
   - ✅ API Connection: Success
   - ⚠️ Authentication: Not logged in (this is fine!)
   - ✅ Database: RLS working correctly

4. **What this means:**
   - Your Supabase connection works ✅
   - Database security is protecting data ✅
   - Everything is configured correctly ✅

#### Option B: Test With Login

1. **Sign Up:**
   ```
   http://localhost:8000/signup.html
   ```
   
   - Enter email and password
   - Password must have: 8+ characters, 1 uppercase, 1 lowercase, 1 number
   - Click "Sign Up"
   - **Check your email** for verification link
   - **Click the link** in the email

2. **Complete Profile:**
   ```
   http://localhost:8000/profile.html
   ```
   
   - Fill in your name
   - Select gender
   - Enter date of birth (must be 18+)
   - Click "Continue to Verification"
   - Should save and redirect to verification page

3. **Check Verification Status:**
   ```
   http://localhost:8000/verification.html
   ```
   
   Should show:
   - ✅ Email Verification: Complete
   - ✅ Profile Completion: Complete
   - ⏳ Identity Verification: Pending (this is normal)

4. **Go to Dashboard:**
   ```
   http://localhost:8000/dashboard.html
   ```

5. **Return to Test Page:**
   ```
   http://localhost:8000/test-connection.html
   ```
   
   Now should show:
   - ✅ API Connection: Success
   - ✅ Authentication: Logged in (shows your email)
   - ✅ Database: Full access (shows your profile)

---

## 🎯 All URLs You Need

### Main Pages
- **Home/Landing:** http://localhost:8000/
- **Sign Up:** http://localhost:8000/signup.html
- **Login:** http://localhost:8000/login.html
- **Complete Profile:** http://localhost:8000/profile.html
- **Verification Status:** http://localhost:8000/verification.html
- **Dashboard:** http://localhost:8000/dashboard.html

### Testing Pages
- **Connection Test:** http://localhost:8000/test-connection.html
- **Supabase Test:** http://localhost:8000/test-supabase.html

### Admin
- **Admin Panel:** http://localhost:8000/admin/

---

## 🐛 Troubleshooting

### "Cannot connect" or "Page not found"

**Problem:** Server isn't running

**Fix:**
```bash
cd "/Users/nityam/Downloads/Bliend Chat"
python3 -m http.server 8000
```

Keep this terminal window open.

---

### "Database Schema Not Set Up"

**Problem:** SQL scripts haven't been run

**Fix:** Follow Step 2 above (Set Up Database)

---

### "RLS Policy Issue Detected"

**Problem:** RLS policies are missing or incorrect

**Fix:** 
1. Go to Supabase SQL Editor
2. Run `supabase/fix-rls-policies.sql`
3. Refresh test page

---

### "Permission denied" (while logged in)

**Problem:** RLS policies need fixing

**Fix:**
```sql
-- Run in Supabase SQL Editor:
-- File: supabase/fix-rls-policies.sql
```

---

### Form data disappears after errors

**Fix:** This should be fixed now. If still happening:
1. Clear browser cache (Cmd+Shift+R / Ctrl+Shift+F5)
2. Try in incognito/private mode
3. Check browser console (F12) for errors

---

### OAuth error in URL

**Problem:** Google OAuth not configured

**Fix:**
1. See `GOOGLE-OAUTH-SETUP.md` for detailed instructions
2. Or use email signup instead (works without OAuth)

---

## 📱 Browser Console (For Debugging)

If something isn't working:

1. **Open Developer Tools:** Press `F12` (or `Cmd+Option+I` on Mac)

2. **Go to Console tab**

3. **Look for messages with emoji:**
   - ✅ = Success
   - ❌ = Error
   - 📝 = Information
   - ⚠️ = Warning

4. **Copy the console output** if you need help

---

## 🔄 Restart Server

If you need to restart the server:

1. **Stop the server:**
   ```bash
   # Find the process
   lsof -ti:8000
   
   # Kill it (replace PID with the number from above)
   kill <PID>
   ```

2. **Start it again:**
   ```bash
   cd "/Users/nityam/Downloads/Bliend Chat"
   python3 -m http.server 8000
   ```

---

## ✅ Success Checklist

You'll know everything is working when:

- [ ] Can access http://localhost:8000/test-connection.html
- [ ] Test page shows mostly green results
- [ ] Can sign up with email
- [ ] Can verify email via link
- [ ] Can complete profile without errors
- [ ] Profile saves to database
- [ ] Can see verification status
- [ ] Can access dashboard

---

## 🎓 What Each Page Does

| Page | Purpose | When to Use |
|------|---------|-------------|
| `index.html` | Landing page | First visit |
| `signup.html` | Create account | New users |
| `login.html` | Sign in | Existing users |
| `profile.html` | Complete profile | After signup/login |
| `verification.html` | Check verification status | After profile completion |
| `dashboard.html` | Main app | After verification |
| `test-connection.html` | Test Supabase setup | Debugging |

---

## 📚 Documentation

**Start with these:**
- `HOW-TO-RUN.md` (this file) - Basic setup
- `FINAL-TEST-SUMMARY.md` - Understanding test results
- `COMPLETE-FIX-GUIDE.md` - Comprehensive fixes

**If you have issues:**
- `TEST-CONNECTION-GUIDE.md` - Detailed test page guide
- `GOOGLE-OAUTH-SETUP.md` - OAuth configuration
- `CHANGES-SUMMARY.md` - What was fixed

---

## 🆘 Still Stuck?

1. Check browser console (F12)
2. Check server terminal for errors
3. Check Supabase Dashboard → Logs
4. Review the documentation above
5. Make sure all SQL scripts were run

**Server is currently running at:** http://localhost:8000

**To stop server:** Press `Ctrl+C` in the terminal window

---

## Quick Command Reference

```bash
# Start server
cd "/Users/nityam/Downloads/Bliend Chat"
python3 -m http.server 8000

# Check if server is running
lsof -ti:8000

# Stop server
kill $(lsof -ti:8000)

# View server logs (if started in background)
tail -f "/Users/nityam/Downloads/Bliend Chat/server.log"
```

---

**Current Status:** ✅ Server running on port 8000  
**Next Step:** Open http://localhost:8000/test-connection.html in your browser
