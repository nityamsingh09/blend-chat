# Testing Checklist for Stranger Connect

## ✅ What's Already Fixed
- SQL migration corrected (dependency order fixed)
- Profile submission JavaScript (UPSERT implemented)
- Video chat Supabase client (using window.supabaseClient)
- OAuth error handling (3-second redirect)
- Camera stream duplicate error (removed from profile.js)

---

## 🔧 Step 1: Apply SQL Migration (REQUIRED)

**You MUST do this first or nothing will work!**

1. Go to: https://amjwayxepayrlvsutshu.supabase.co
2. Click **SQL Editor** in left sidebar
3. Click **New Query**
4. Copy ENTIRE contents of `/supabase/FINAL-FIX-CORRECTED.sql`
5. Paste into SQL Editor
6. Click **Run** (or press Cmd+Enter)
7. Wait for success message: "Success. No rows returned"

### Verification Queries
After running migration, run these one by one to verify:

```sql
-- Should return 1 row showing the is_admin function exists
SELECT routine_name FROM information_schema.routines 
WHERE routine_name = 'is_admin';

-- Should return 7 (the 7 policies on profiles table)
SELECT COUNT(*) FROM pg_policies WHERE tablename = 'profiles';

-- Should show name and date_of_birth as nullable (is_nullable = 'YES')
SELECT column_name, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'profiles' 
AND column_name IN ('name', 'date_of_birth');

-- Should return FALSE (you're not an admin)
SELECT is_admin();
```

**Expected Results:**
- ✅ is_admin function exists
- ✅ 7 policies on profiles table
- ✅ name and date_of_birth are nullable
- ✅ is_admin() returns FALSE

---

## 🧪 Step 2: Test Authentication Flow

### Test 2A: Email Signup
1. Open: http://localhost:8000/signup.html
2. Enter email: `test1@example.com`
3. Enter password: `Test123456!`
4. Click **Sign Up**
5. ✅ Should redirect to profile.html
6. ✅ Check browser console - should see "Profile initialized"

### Test 2B: Email Login
1. Open: http://localhost:8000/login.html
2. Enter same credentials: `test1@example.com` / `Test123456!`
3. Click **Log In**
4. ✅ Should redirect to profile.html
5. ✅ No errors in console

### Test 2C: Google OAuth (Optional)
1. Click **Continue with Google**
2. If error appears: "Google OAuth not configured"
   - ✅ This is EXPECTED if OAuth not set up
   - ✅ Should auto-redirect to signup.html after 3 seconds
3. If OAuth IS configured:
   - Complete Google sign-in
   - ✅ Should redirect to profile.html

---

## 📝 Step 3: Test Profile Submission

**This is where the "Permission Denied" error was happening!**

1. Already logged in from Step 2? Good!
2. On profile.html, fill out form:
   - **Name:** John Doe
   - **Gender:** Male
   - **Date of Birth:** 2000-01-01 (must be 18+)
3. Grant camera/microphone access when prompted
4. Click **Continue to Verification**
5. ✅ Should redirect to verification.html
6. ✅ Check browser console - should see "Profile updated successfully"
7. ✅ NO "Permission denied" or "42501" errors

### Verify in Supabase
1. Go to: https://amjwayxepayrlvsutshu.supabase.co
2. Click **Table Editor** > **profiles**
3. ✅ Should see your profile row with:
   - name: "John Doe"
   - gender: "male"
   - date_of_birth: "2000-01-01"
   - is_profile_complete: true
   - account_status: "active"

---

## 🎥 Step 4: Test Video Chat (Single User)

**Note:** Full matching requires TWO users, but we can test initialization

1. Click **Continue** on verification.html
2. Should redirect to dashboard.html
3. Click **Start Video Chat** button
4. Should redirect to video-chat.html
5. ✅ Should see "Searching for someone to chat with..."
6. ✅ Check browser console - should see:
   - "Init matching system..."
   - "Starting search..."
   - NO "supabase.from is not a function" error
7. ✅ Camera preview should appear in bottom-right corner
8. Click **Cancel** to stop searching

### Verify in Supabase
1. Go to Table Editor > **active_sessions**
2. ✅ Should see your user_id with:
   - is_searching: true
   - session_state: "searching"
   - matched_with: null
   - last_heartbeat: recent timestamp

---

## 👥 Step 5: Test Video Chat Matching (TWO Users)

**You need two browsers or one browser + incognito mode**

### Browser 1 (User A):
1. Open: http://localhost:8000
2. Sign up: `userA@example.com` / `Test123456!`
3. Complete profile: Name="User A", Gender=Male, DOB=2000-01-01
4. Go to video-chat.html
5. Click **Start Searching**
6. ✅ Should see "Searching..."

### Browser 2 (User B) - Incognito:
1. Open incognito: http://localhost:8000
2. Sign up: `userB@example.com` / `Test123456!`
3. Complete profile: Name="User B", Gender=Female, DOB=1995-05-15
4. Go to video-chat.html
5. Click **Start Searching**
6. ✅ Should see "Searching..." then "Match found! Connecting..."

### Expected Result:
- ✅ Both users see "Match found! Connecting..."
- ✅ Both users see "Connected" in top-left
- ✅ Controls appear at bottom
- ✅ User A sees User B's video (once WebRTC connects)
- ✅ User B sees User A's video (once WebRTC connects)

### Browser Console Check:
```
Match found: { user_id: "...", profile: {...} }
Connection state: connecting
Connection state: connected
✅ Remote stream received
```

---

## 🐛 Step 6: Common Issues & Solutions

### Issue 1: "Permission denied for table admin_roles"
**Cause:** SQL migration not applied
**Solution:** Go back to Step 1 and run FINAL-FIX-CORRECTED.sql

### Issue 2: "supabase.from is not a function"
**Cause:** Old matching.js cached in browser
**Solution:** Hard refresh (Cmd+Shift+R on Mac, Ctrl+Shift+R on Windows)

### Issue 3: Profile form does nothing
**Cause:** Age under 18 or SQL migration not applied
**Solution:** 
- Use date of birth that makes you 18+ years old
- Verify SQL migration ran successfully

### Issue 4: "Google OAuth not configured"
**Cause:** OAuth not set up in Supabase (this is OPTIONAL)
**Solution:** 
- Ignore and use email/password login instead
- OR follow GOOGLE-OAUTH-SETUP.md to configure OAuth

### Issue 5: Matching never finds partner
**Cause:** Only one user searching (need two!)
**Solution:** 
- Open incognito window
- Create second account
- Both users click "Start Searching" at same time

### Issue 6: Video doesn't connect after match
**Cause:** WebRTC signaling issue (this is advanced)
**Solution:** 
- Check both browser consoles for errors
- Verify signaling table has messages
- May need STUN/TURN server configuration
- Check firewall/network isn't blocking WebRTC

---

## 📊 Step 7: Database Health Check

Run these queries in Supabase SQL Editor:

```sql
-- Count total users
SELECT COUNT(*) as total_users FROM auth.users;

-- Count complete profiles
SELECT COUNT(*) as complete_profiles 
FROM profiles 
WHERE is_profile_complete = true;

-- Check active sessions
SELECT user_id, is_searching, matched_with, session_state, last_heartbeat
FROM active_sessions
ORDER BY last_heartbeat DESC;

-- Check for any bans
SELECT user_id, reason, status, expires_at
FROM bans
WHERE status = 'active';

-- Check signaling messages (should be empty when no calls active)
SELECT sender_id, receiver_id, type, created_at
FROM signaling
ORDER BY created_at DESC
LIMIT 10;
```

---

## ✅ Success Criteria

Your app is working correctly if:

1. ✅ SQL migration applied with no errors
2. ✅ Signup works (email/password)
3. ✅ Login works (redirects to profile or dashboard)
4. ✅ Profile submission saves to database
5. ✅ No "Permission denied" errors
6. ✅ No "supabase.from is not a function" errors
7. ✅ Single user can start searching (shows "Searching...")
8. ✅ Two users can match and see "Match found!"
9. ✅ Camera permissions work
10. ✅ Controls appear after match

---

## 🚀 Next Steps After Testing

Once everything works:

1. **Test reporting system:**
   - Match with another user
   - Click Report button
   - Submit report with reason
   - Verify report saved in reports table

2. **Test blocking:**
   - Report a user with "Also block" checked
   - Verify blocked_user appears in blocks table
   - Verify you never match with them again

3. **Test age validation:**
   - Try profile with DOB making you under 18
   - Should show error: "You must be 18 or older"

4. **Test session cleanup:**
   - Start searching
   - Close browser tab
   - Check active_sessions table
   - Session should clean up after 2 minutes

5. **Deploy to production:**
   - Follow DEPLOYMENT.md
   - Set up custom domain
   - Configure OAuth properly
   - Set up monitoring

---

## 📝 Notes

- **Camera/Mic:** Browser will ask permission on first use
- **HTTPS:** WebRTC requires HTTPS in production (localhost is OK for testing)
- **TURN Server:** For production, you may need TURN server for NAT traversal
- **Performance:** Current setup handles ~100 concurrent users (scale with connection pooling)
- **Security:** RLS policies protect user data, is_admin() uses SECURITY DEFINER safely

---

## ❓ Questions?

If you encounter issues not covered here:

1. Check browser console for errors
2. Check Supabase logs (Dashboard > Logs)
3. Verify SQL migration ran completely
4. Try hard refresh (Cmd+Shift+R)
5. Check network tab for failed requests

**Most common fix:** Hard refresh the browser! (Clears cached JavaScript)
