# Testing Instructions - Profile Page Fix

## What Was Fixed

**JavaScript Syntax Error:**
```
Uncaught SyntaxError: Identifier 'cameraStream' has already been declared (at profile.html:77:13)
```

**Root Cause:** Variable `cameraStream` was declared twice in global scope (profile.html:79 and js/profile.js:303)

**Solution:** Removed duplicate from js/profile.js, kept single declaration in profile.html

---

## Testing Steps

### Step 1: Open Chrome DevTools Console

1. Open **Chrome** (or Chromium-based browser)
2. Press `F12` or `Cmd+Option+I` (Mac) to open DevTools
3. Click on the **Console** tab
4. Navigate to: `http://localhost:8000/profile.html`

### Step 2: Check for Syntax Errors

**Expected Output (Good):**
```
✅ Supabase client initialized successfully
🚀 Profile page initializing...
👤 Current user: your-email@example.com
📋 Checking existing profile...
```

**What Should NOT Appear:**
```
❌ Uncaught SyntaxError: Identifier 'cameraStream' has already been declared
```

### Step 3: Test Form Submission

Fill in the form:
- **Name:** Your Name
- **Gender:** Select Male or Female
- **Date of Birth:** Select a date (must be 18+ years ago)

Click: **"Continue to Verification"**

### Step 4: Observe Console Output

#### Scenario A: Success (Profile Saved)
```
📋 Form submit event triggered
🔒 Form locked, starting submission...
🚀 Calling ProfileHelper.updateUserProfile...
📬 Profile update result: {success: true, ...}
✅ Profile saved successfully
🔄 Redirecting to verification page...
🚀 Executing redirect to /verification.html
```

**Result:** Page redirects to `verification.html` after 1 second

#### Scenario B: Database Error (RLS Policy Issue)
```
📋 Form submit event triggered
🔒 Form locked, starting submission...
🚀 Calling ProfileHelper.updateUserProfile...
❌ Database error details: {code: "42501", message: "permission denied for table profiles", ...}
❌ Update payload was: {name: "Your Name", gender: "male", ...}
❌ User ID was: xxxxx-xxxxx-xxxxx
❌ Profile save failed: Permission denied. Database policies may need updating...
```

**Result:** Error message displayed on page, button re-enabled

#### Scenario C: No Data Returned (UPDATE Found No Rows)
```
📋 Form submit event triggered
🔒 Form locked, starting submission...
🚀 Calling ProfileHelper.updateUserProfile...
❌ No data returned from update operation
This usually means no rows matched the WHERE condition
User ID used: xxxxx-xxxxx-xxxxx
❌ Profile save failed: Profile update completed but no data returned...
```

**Result:** Error message displayed on page, button re-enabled

---

## What to Report

Copy and paste the following information:

### 1. Syntax Errors
```
[] No syntax errors (page loads successfully)
[] Still seeing syntax errors (copy the error here):
```

### 2. Console Output During Form Submission
```
(Paste all console logs from clicking the button here)
```

### 3. Error Message Displayed on Page
```
(If any error appears on the page itself, copy it here)
```

### 4. Network Tab (If Needed)
If the form submission seems to hang:
1. Go to DevTools → **Network** tab
2. Filter: `profiles` or `supabase`
3. Look for any requests
4. Click on the request → **Preview** or **Response** tab
5. Copy the response

### 5. Did Navigation Happen?
```
[] Page redirected to verification.html
[] Page stayed on profile.html with error
[] Button does nothing (no console logs)
```

---

## Expected Issues (Known)

After the syntax fix, you may encounter these **database-related** issues:

### Issue 1: Permission Denied (RLS Policies)
**Error Code:** `42501`  
**Message:** "permission denied for table profiles"

**Cause:** Row Level Security policies are blocking the UPDATE operation

**Fix Required:** Run SQL to update RLS policies (separate fix)

### Issue 2: No Rows Updated
**Message:** "Profile update completed but no data returned"

**Cause:** 
- UPDATE expects existing row but none found
- Should use UPSERT instead

**Fix Required:** Change `profile.js` to use UPSERT (separate fix)

### Issue 3: Trigger Created Invalid Rows
**Cause:** The `handle_new_user()` trigger creates rows with NULL values

**Fix Required:** Already addressed in previous SQL fixes

---

## Quick Verification Checklist

- [ ] Server is running: `http://localhost:8000`
- [ ] Chrome DevTools Console is open
- [ ] No red syntax errors appear when page loads
- [ ] Form fields can be filled
- [ ] "Continue to Verification" button is clickable
- [ ] Console shows logs when button is clicked
- [ ] Error messages (if any) are displayed on the page
- [ ] Actual database errors are shown (not generic messages)

---

## Next Steps After Testing

Depending on your test results:

1. **If syntax error is GONE:** ✅ Report the database error details
2. **If syntax error PERSISTS:** ❌ Report the exact line number and error
3. **If button does nothing:** 📋 Check if `ProfileHelper` is loaded (console: `window.ProfileHelper`)
4. **If form submits successfully:** 🎉 Verify data is in Supabase `profiles` table

---

## Database Verification

If form submission appears successful, verify in Supabase:

1. Go to: `https://amjwayxepayrlvsutshu.supabase.co`
2. Navigate to: **Table Editor** → **profiles**
3. Find your user's row (by `id` or email)
4. Check these columns:
   - `name` - Should have your entered name
   - `gender` - Should be "male" or "female"
   - `date_of_birth` - Should be your entered date
   - `is_profile_complete` - Should be `TRUE`
   - `updated_at` - Should be recent timestamp

If values are still NULL, the UPDATE is not saving despite appearing to succeed.

---

## Success Criteria

✅ **Syntax Fix Successful When:**
- Page loads without `SyntaxError: Identifier 'cameraStream' has already been declared`
- Console shows initialization logs
- Form submit triggers console logs
- Actual database errors are displayed (if any)

The syntax error fix is **independent** of whether profile save succeeds.
Database issues are a **separate problem** to be fixed next.
