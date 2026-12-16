# Test Connection Page - User Guide

## Overview

The `test-connection.html` page is a diagnostic tool that helps you verify your Supabase configuration is working correctly. It runs three separate tests to isolate and identify issues.

## What It Tests

### Test 1: Supabase API Connection ✅
**Purpose:** Verify the Supabase JavaScript client can reach your Supabase project.

**What it checks:**
- Supabase client library loaded from CDN
- Client initialized with correct URL and anon key
- Network connectivity to Supabase servers
- API endpoints are reachable

**Expected Results:**
- ✅ **Success:** "Supabase API Connection Successful"
- ❌ **Failure:** Network error, invalid URL, or client initialization issue

**Common Issues:**
- Client not initialized → Check `js/supabase.js` is loaded
- Network error → Check internet connection or firewall
- Invalid URL → Verify SUPABASE_URL in `js/supabase.js`

---

### Test 2: Authentication Status 🔐
**Purpose:** Check if a user is currently logged in and authentication system is working.

**What it checks:**
- Current session status
- User information (if logged in)
- Email verification status
- Session validity

**Expected Results (Not Logged In):**
- ⚠️ **Warning:** "Authentication Status: NOT LOGGED IN"
- This is **not an error** - it's expected behavior for anonymous users
- Shows buttons to log in or sign up

**Expected Results (Logged In):**
- ✅ **Success:** "Authentication Status: LOGGED IN"
- Displays user email, ID, email verification status
- Shows when session was created

**Common Issues:**
- None - both logged in and logged out states are valid

---

### Test 3: Database Access 🗄️
**Purpose:** Test Row Level Security (RLS) policies and database schema setup.

**What it checks:**
- Profiles table exists
- RLS policies are configured
- Authenticated users can access their own profile
- Anonymous users are correctly denied access

**Expected Results (Not Logged In):**
- ✅ **Success:** "Database and RLS Working Correctly"
- Shows that RLS denied access (this is **correct** behavior)
- Explains that anonymous users cannot access profiles
- Provides login/signup buttons

**Why This is Success:**
> The database correctly denied access because you're not logged in. This proves RLS is working as intended - only authenticated users can see their own profiles. This is proper security behavior.

**Expected Results (Logged In, No Profile):**
- ✅ **Success:** "Database Access Working"
- User is authenticated
- RLS policies allow access
- No profile exists yet (expected for new users)
- Shows button to complete profile

**Expected Results (Logged In, Profile Exists):**
- ✅ **Success:** "Full Database Access Confirmed"
- Shows complete profile data
- RLS policies working correctly
- Everything configured properly

**Common Issues:**
- ❌ "Database Schema Not Set Up" → Run SQL scripts (see below)
- ⚠️ "RLS Policy Issue Detected" → Run `supabase/fix-rls-policies.sql`
- ⚠️ "Anonymous Access Allowed" → Security issue, run RLS fix

---

## How to Use

### Before Login (Anonymous User)

1. **Navigate to test page:**
   ```
   http://localhost:8000/test-connection.html
   ```

2. **What you should see:**
   - ✅ Test 1 (API): Success
   - ⚠️ Test 2 (Auth): Not logged in (expected)
   - ✅ Test 3 (Database): RLS correctly denying access (expected)

3. **This is CORRECT behavior:**
   - The "permission denied" for database access is intentional
   - It proves your RLS policies are protecting user data
   - Anonymous users should not access the profiles table

4. **Next steps:**
   - Click "Log In" or "Sign Up" to test authenticated access
   - Return to this page after logging in

### After Login (Authenticated User)

1. **Log in first:**
   - Go to http://localhost:8000/login.html
   - Sign in with your account
   - Or create a new account via signup

2. **Return to test page:**
   ```
   http://localhost:8000/test-connection.html
   ```

3. **What you should see:**
   - ✅ Test 1 (API): Success
   - ✅ Test 2 (Auth): Logged in (shows your email)
   - ✅ Test 3 (Database): Full access (shows your profile or "no profile yet")

4. **This confirms:**
   - Authentication working
   - Session persisting correctly
   - RLS policies allowing authorized access
   - Your profile is accessible

---

## Interpreting Results

### ✅ All Green (Not Logged In)
```
✅ Supabase API Connection Successful
⚠️ Authentication Status: NOT LOGGED IN
✅ Database and RLS Working Correctly
```
**Meaning:** Everything is configured correctly. RLS is protecting data as expected.

**Action:** None needed. This is correct behavior.

---

### ✅ All Green (Logged In)
```
✅ Supabase API Connection Successful
✅ Authentication Status: LOGGED IN
✅ Full Database Access Confirmed
```
**Meaning:** Perfect! Everything working as intended.

**Action:** You're ready to use the application.

---

### ❌ Database Schema Not Set Up
```
✅ Supabase API Connection Successful
✅ Authentication Status: [varies]
❌ Database Schema Not Set Up
```
**Meaning:** Profiles table doesn't exist in your database.

**Fix:**
1. Open [Supabase SQL Editor](https://supabase.com/dashboard/project/amjwayxepayrlvsutshu/sql)
2. Run `supabase/schema.sql`
3. Run `supabase/policies.sql`
4. Run `supabase/fix-rls-policies.sql`
5. Refresh test page

**Detailed Instructions:** See `COMPLETE-FIX-GUIDE.md` → "Required Database Changes"

---

### ⚠️ RLS Policy Issue (Logged In)
```
✅ Supabase API Connection Successful
✅ Authentication Status: LOGGED IN
⚠️ RLS Policy Issue Detected
```
**Meaning:** You're logged in but can't access your profile. RLS policies are missing or misconfigured.

**Fix:**
1. Open [Supabase SQL Editor](https://supabase.com/dashboard/project/amjwayxepayrlvsutshu/sql)
2. Check existing policies:
   ```sql
   SELECT policyname, cmd FROM pg_policies 
   WHERE tablename = 'profiles';
   ```
3. If policies are missing or incorrect, run:
   ```
   supabase/fix-rls-policies.sql
   ```
4. Refresh test page

**Expected Policies:** Should have 7 policies on profiles table:
- Users can view own profile (SELECT)
- Users can view active profiles (SELECT)
- Users can insert own profile (INSERT)
- Users can update own profile (UPDATE)
- Admins can view all profiles (SELECT)
- Admins can update profiles (UPDATE)
- Admins can insert profiles (INSERT)

---

### ⚠️ Anonymous Access Allowed
```
✅ Supabase API Connection Successful
⚠️ Authentication Status: NOT LOGGED IN
⚠️ Unexpected: Anonymous Access Allowed
```
**Meaning:** Security issue! Anonymous users can access profiles. RLS not properly configured.

**Fix:**
1. **Immediately** run `supabase/fix-rls-policies.sql`
2. This will enable RLS and create proper policies
3. Verify by refreshing test page
4. Should now show "RLS Working Correctly"

**Security Note:** This is a critical security issue if present. User profiles should never be accessible to anonymous users.

---

## Manual Testing Commands

If you want to test database access manually in Supabase SQL Editor:

### Check if logged in (run in browser console):
```javascript
const user = await window.supabaseClient.auth.getUser();
console.log(user.data.user);
```

### Check policies (run in SQL Editor):
```sql
SELECT 
    schemaname,
    tablename,
    policyname,
    cmd as command,
    qual as using_expression,
    with_check as with_check_expression
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;
```

### Check RLS is enabled (run in SQL Editor):
```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename = 'profiles';
```
Should return `rowsecurity = true`

### Test your own profile access (run in SQL Editor while logged in):
```sql
SELECT * FROM profiles WHERE id = auth.uid();
```
Should return your profile or empty result (if no profile exists yet)

---

## Understanding RLS Behavior

### What is Row Level Security (RLS)?

RLS is a database security feature that controls which rows users can access. For Bliend Chat:

- **Authenticated users** can:
  - Read their own profile
  - Insert their own profile (during signup)
  - Update their own profile
  - View profiles of other active users (for matching)

- **Anonymous users** cannot:
  - Read any profiles
  - Insert profiles
  - Update profiles
  - View any user data

### Why "Permission Denied" is Good

When you see "permission denied for table profiles" **while not logged in**, this is **correct behavior**. It means:

1. ✅ RLS is enabled and working
2. ✅ Policies are protecting user data
3. ✅ Anonymous users cannot access private information
4. ✅ Your database is secure

**Only worry** if you see permission denied **while logged in** - that indicates a policy misconfiguration.

---

## Common Confusion

### "I see permission denied but the test says success?"

This is correct! The test distinguishes between:

1. **Expected RLS denial** (not logged in) → ✅ Success
2. **Unexpected RLS denial** (logged in) → ⚠️ Warning/Error

The test page understands that RLS denials for anonymous users are proper security behavior.

---

## Browser Console Logs

The test page logs detailed information to the browser console. Press `F12` to open Developer Tools and check the Console tab.

**Good logs (not logged in):**
```
=== Running All Tests ===
--- Test 1: API Connection ---
✓ Client object exists
✓ Client.auth exists: true
✓ Client.from exists: true
✅ API connection successful
--- Test 2: Authentication Status ---
⚠️ No user logged in (expected for anonymous test)
--- Test 3: Database Access ---
Authenticated: false
✅ Expected RLS denial for unauthenticated user
```

**Good logs (logged in):**
```
=== Running All Tests ===
--- Test 1: API Connection ---
✅ API connection successful
--- Test 2: Authentication Status ---
✅ User authenticated: user@example.com
--- Test 3: Database Access ---
Authenticated: true
User ID: abc-123-def
✅ Full database access confirmed
Profile data: {...}
```

---

## Quick Reference

| Scenario | Test 1 | Test 2 | Test 3 | Action |
|----------|--------|--------|--------|--------|
| Anonymous, DB configured | ✅ Success | ⚠️ Not logged in | ✅ RLS working | None - this is correct |
| Logged in, has profile | ✅ Success | ✅ Logged in | ✅ Full access | None - everything working |
| Logged in, no profile | ✅ Success | ✅ Logged in | ✅ Access, no profile | Complete your profile |
| DB not set up | ✅ Success | [varies] | ❌ Schema missing | Run SQL scripts |
| RLS misconfigured (logged in) | ✅ Success | ✅ Logged in | ⚠️ Policy issue | Run fix-rls-policies.sql |
| RLS disabled (security issue) | ✅ Success | ⚠️ Not logged in | ⚠️ Anonymous access | Run fix-rls-policies.sql |

---

## Related Documentation

- **Database Setup:** `COMPLETE-FIX-GUIDE.md` → "Required Database Changes"
- **RLS Policies:** `supabase/fix-rls-policies.sql`
- **OAuth Setup:** `GOOGLE-OAUTH-SETUP.md`
- **Full Application Flow:** `COMPLETE-FIX-GUIDE.md` → "Testing Instructions"

---

## Support

If tests fail and you can't resolve them:

1. Check browser console (F12) for detailed error messages
2. Check [Supabase Dashboard Logs](https://supabase.com/dashboard/project/amjwayxepayrlvsutshu/logs/explorer)
3. Review `COMPLETE-FIX-GUIDE.md` for comprehensive fixes
4. Provide console logs and test results when asking for help
