# ⚡ Quick Start - Just 3 Steps!

## ✅ Your server is RUNNING!

Open your browser and try these steps:

---

## Step 1: Test Connection (30 seconds)

**Copy this URL and paste in your browser:**
```
http://localhost:8000/test-connection.html
```

**What you should see:**
- ✅ Green checks = Good!
- ⚠️ Yellow warning "Not logged in" = Normal!
- ❌ Red X = Need to fix (see below)

**If you see RED errors:** Jump to "Fix Database" below

**If mostly GREEN:** Everything works! Continue to Step 2

---

## Step 2: Create Account (2 minutes)

**Go to:**
```
http://localhost:8000/signup.html
```

**Fill in:**
- Email: (your real email)
- Password: (at least 8 characters, 1 uppercase, 1 lowercase, 1 number)

**Click "Sign Up"**

**Check your email** for verification link and click it

---

## Step 3: Complete Profile (1 minute)

**You'll be at:**
```
http://localhost:8000/profile.html
```

**Fill in:**
- Name: (your name)
- Gender: (select)
- Date of Birth: (must be 18+)

**Click "Continue to Verification"**

Should save and show verification page!

---

## 🎉 That's It!

**You should now see:**
```
http://localhost:8000/verification.html
```

With:
- ✅ Email Verified
- ✅ Profile Complete
- ⏳ Identity Pending (normal)

**Go to Dashboard:**
```
http://localhost:8000/dashboard.html
```

---

## 🔧 Fix Database (If Needed)

**Only do this if you saw RED errors on test page**

### Quick Fix:

1. **Open:** https://supabase.com/dashboard/project/amjwayxepayrlvsutshu/sql

2. **Copy this file and paste in SQL Editor:**
   - File: `supabase/fix-rls-policies.sql`
   - Location: Look in your project folder
   - Open in text editor, copy ALL text
   - Paste in Supabase, click "Run"

3. **Copy this file and paste in SQL Editor:**
   - File: `supabase/fix-profile-trigger.sql`  
   - Open in text editor, copy ALL text
   - Paste in Supabase, click "Run"

4. **Go back to test page and refresh:**
   ```
   http://localhost:8000/test-connection.html
   ```

Should now be GREEN!

---

## 🆘 Problems?

### "Can't connect" or "Page not loading"

**Server might be stopped. Run this in Terminal:**

```bash
cd "/Users/nityam/Downloads/Bliend Chat"
python3 -m http.server 8000
```

Then try again: http://localhost:8000/test-connection.html

---

### "Permission denied" error

**Run the database fix above**

---

### Form data disappears

**Clear your browser cache:**
- Chrome/Brave: Cmd+Shift+R (Mac) or Ctrl+Shift+F5 (Windows)
- Then try again

---

### Age validation error

**Make sure your birth date makes you 18 or older**
- The site requires users to be 18+
- Use a date that's at least 18 years ago

---

## 📱 Check Browser Console

If something's wrong:

1. Press **F12** (or **Cmd+Option+I** on Mac)
2. Click **Console** tab
3. Look for red errors
4. Copy the error messages

---

## ✅ All Working?

**Test the full flow:**

1. ✅ Test page shows green → http://localhost:8000/test-connection.html
2. ✅ Can sign up → http://localhost:8000/signup.html
3. ✅ Verify email (check inbox)
4. ✅ Complete profile → http://localhost:8000/profile.html
5. ✅ See verification status → http://localhost:8000/verification.html
6. ✅ Access dashboard → http://localhost:8000/dashboard.html

---

## 📚 More Help

**Detailed guides in your project folder:**
- `HOW-TO-RUN.md` - Complete setup guide
- `FINAL-TEST-SUMMARY.md` - Understanding test results
- `COMPLETE-FIX-GUIDE.md` - All fixes explained

---

## 🎯 Key URLs

| What | URL |
|------|-----|
| **Test Page** | http://localhost:8000/test-connection.html |
| **Sign Up** | http://localhost:8000/signup.html |
| **Login** | http://localhost:8000/login.html |
| **Profile** | http://localhost:8000/profile.html |
| **Verification** | http://localhost:8000/verification.html |
| **Dashboard** | http://localhost:8000/dashboard.html |

---

**Server Status:** ✅ Running on http://localhost:8000

**First Step:** Open http://localhost:8000/test-connection.html in your browser NOW!
