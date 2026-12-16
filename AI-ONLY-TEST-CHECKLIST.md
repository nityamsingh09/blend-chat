# AI-Only Gender Detection - Test Checklist

## ✅ Quick Testing Guide

### Prerequisites
- [ ] SQL migration applied: `ADD-AI-VERIFICATION-FIELDS.sql`
- [ ] Server running: `python -m http.server 8000`
- [ ] Camera/webcam connected
- [ ] Browser: Chrome/Firefox/Safari

---

## Test 1: Verify Gender Dropdown Removed

### Steps
1. Open: `http://localhost:8000/signup.html`
2. Create account: `aionly@example.com` / `Test123456!`
3. Redirects to `profile.html`

### Expected Results
- [ ] ❌ NO gender dropdown visible
- [ ] ✅ Label says "AI Gender Verification"
- [ ] ✅ Description: "Your gender will be detected using AI facial recognition"
- [ ] ✅ Button visible: "🎥 Click Here for Gender Verification"
- [ ] ✅ Button is ENABLED (not disabled)
- [ ] ✅ No manual gender selection option anywhere

---

## Test 2: AI Verification Required

### Steps
1. Fill Name: "Test User"
2. Fill DOB: "2000-01-01"
3. DO NOT click verification button
4. Click "Continue to Verification"

### Expected Results
- [ ] ❌ Form submission BLOCKED
- [ ] ✅ Error message: "Please complete AI gender verification before continuing"
- [ ] ✅ No redirect happens
- [ ] ✅ Submit button does not work without AI verification

---

## Test 3: AI Detection Flow

### Steps
1. Click "🎥 Click Here for Gender Verification"
2. Grant camera permission
3. Wait for models to load (~2-3 seconds)
4. Follow gesture instructions:
   - Look LEFT
   - Look RIGHT
   - BLINK
5. Wait for AI analysis

### Expected Results
- [ ] ✅ Modal opens with camera preview
- [ ] ✅ "Loading AI models..." message shows
- [ ] ✅ Camera starts successfully
- [ ] ✅ Gesture indicators appear: 👈 👉 👁️
- [ ] ✅ Instructions update in real-time
- [ ] ✅ Gestures turn green when complete
- [ ] ✅ "Analyzing facial features..." message shows
- [ ] ✅ Results display after ~10-12 seconds

---

## Test 4: AI Results Display

### Expected Modal Content
```
AI Detection Result

AI-Detected Gender:  Male (or Female)
                    (large, centered)

Confidence:         68%

Male: 68%  |  Female: 32%

✅ Gender Detected: Male (68% confidence)

[Cancel]  [Retry]  [Accept Result]
```

### Verify
- [ ] ✅ NO "Selected Gender" field (removed)
- [ ] ✅ Shows "AI-Detected Gender" only
- [ ] ✅ Large, centered gender display
- [ ] ✅ Shows confidence percentage
- [ ] ✅ Shows male/female breakdown
- [ ] ✅ Status message present
- [ ] ✅ Three buttons visible

---

## Test 5: Good Confidence (≥ 50%)

### Scenario
AI detects with 68% confidence

### Expected
- [ ] ✅ Status: "✅ Gender Detected: Male (68% confidence)"
- [ ] ✅ Green success styling
- [ ] ✅ "Accept Result" button enabled
- [ ] ✅ Can click "Accept Result"

### After Clicking Accept
- [ ] ✅ Modal closes
- [ ] ✅ Green badge appears in form
- [ ] ✅ Badge text: "✅ Gender Verified by AI"
- [ ] ✅ Shows: "Detected: Male (68% confidence)"
- [ ] ✅ Submit button now works

---

## Test 6: Low Confidence (< 50%)

### How to Test
- Use poor lighting
- Or at side angle
- Or partially obscured face

### Expected
- [ ] ⚠️ Status: "⚠️ Confidence Too Low (45%) - Please retry"
- [ ] ⚠️ Yellow/orange warning styling
- [ ] ⚠️ Button says "Accept Anyway" (not recommended)
- [ ] ✅ "Retry" button prominently displayed

### After Clicking Retry
- [ ] ✅ Modal stays open
- [ ] ✅ Camera still running
- [ ] ✅ Verification runs again
- [ ] ✅ New results displayed

---

## Test 7: Profile Submission with AI Data

### Steps
1. Complete AI verification (≥50% confidence)
2. Accept result
3. Fill name and DOB
4. Click "Continue to Verification"

### Expected Results
- [ ] ✅ Form submits successfully
- [ ] ✅ Redirects to verification.html
- [ ] ✅ No errors in console

### Verify in Database
```sql
SELECT 
    name,
    gender,
    gender_verified_by_ai,
    gender_confidence,
    gender_verified_at,
    is_profile_complete
FROM profiles
ORDER BY created_at DESC
LIMIT 1;
```

- [ ] ✅ `gender`: 'male' or 'female'
- [ ] ✅ `gender_verified_by_ai`: true
- [ ] ✅ `gender_confidence`: 50-100
- [ ] ✅ `gender_verified_at`: recent timestamp
- [ ] ✅ `is_profile_complete`: true

---

## Test 8: Confidence Threshold Enforcement

### Steps
1. Complete AI verification with <50% confidence
2. Click "Accept Anyway"
3. Try to submit form

### Expected Results
- [ ] ❌ Form submission BLOCKED
- [ ] ✅ Error: "AI confidence too low (45%). Please retry verification for better accuracy"
- [ ] ✅ Must retry until confidence ≥ 50%

---

## Test 9: DevTools Bypass Attempt

### Steps (Advanced)
1. Open DevTools (F12)
2. Go to Console
3. Try to bypass AI verification:
```javascript
document.getElementById('gender').value = 'male';
document.getElementById('genderConfidence').value = '100';
document.getElementById('genderVerified').value = 'true';
```
4. Try to submit form

### Expected Results
- [ ] ⚠️ Client-side: Form may submit
- [ ] ✅ Server-side: Database rejects
- [ ] ✅ Error returned: Constraint violation
- [ ] ✅ Profile NOT created
- [ ] ✅ `gender_verified_by_ai` check fails

**Why It Fails:**
- Client sets hidden inputs
- But server checks actual `gender_verified_by_ai` field in DB
- Database constraint requires `gender_verified_by_ai = TRUE`
- Hidden input doesn't set DB field
- Constraint violation prevents save

---

## Test 10: Hidden Inputs Check

### Steps
1. Complete AI verification successfully
2. Open DevTools → Elements
3. Find hidden inputs:
   - `<input type="hidden" id="gender">`
   - `<input type="hidden" id="genderConfidence">`
   - `<input type="hidden" id="genderVerified">`

### Expected Values After Accepting AI Result
- [ ] ✅ `gender`: 'male' or 'female'
- [ ] ✅ `genderConfidence`: numeric (50-100)
- [ ] ✅ `genderVerified`: 'true'

### Expected Values Before AI Verification
- [ ] ✅ `gender`: '' (empty)
- [ ] ✅ `genderConfidence`: '' (empty)
- [ ] ✅ `genderVerified`: 'false'

---

## Test 11: Retry Functionality

### Steps
1. Complete AI verification
2. View results
3. Click "Retry" button

### Expected Results
- [ ] ✅ Results hidden
- [ ] ✅ Camera still running
- [ ] ✅ Gestures reset (grey)
- [ ] ✅ Instructions restart
- [ ] ✅ Full verification runs again
- [ ] ✅ New results displayed
- [ ] ✅ Can retry multiple times

---

## Test 12: Cancel During Verification

### Steps
1. Click "🎥 Click Here for Gender Verification"
2. Camera opens
3. During gestures, click "Cancel"

### Expected Results
- [ ] ✅ Modal closes immediately
- [ ] ✅ Camera stops (light turns off)
- [ ] ✅ No verification saved
- [ ] ✅ Can click button again to restart

---

## Test 13: Multiple Users

### Test A: Male User
1. Male person faces camera
2. Run verification
3. Expected: Detects "male" with 60-80% confidence

### Test B: Female User
1. Female person faces camera
2. Run verification
3. Expected: Detects "female" with 60-80% confidence

### Verify
- [ ] ✅ Both can complete profile
- [ ] ✅ Both get appropriate gender assigned
- [ ] ✅ Both stored in database correctly

---

## Test 14: Console Output Verification

### Open Browser Console During Verification

### Expected Logs
```
🤖 Initializing AI gender detection...
✅ TensorFlow.js version: 4.11.0
📦 Loading BlazeFace model...
✅ Face detection model loaded
✅ Gender classification model initialized
🔍 Detecting faces...
✅ Face detected: 1 face(s)
📊 Facial features extracted
🎯 Gender prediction: { gender: 'male', confidence: 68 }
✅ AI verification accepted: { gender: 'male', confidence: 68, verified: true }
```

### Verify
- [ ] ✅ No errors in console
- [ ] ✅ Models load successfully
- [ ] ✅ Face detection works
- [ ] ✅ Gender prediction logged
- [ ] ✅ Verification acceptance logged

---

## Test 15: Edge Cases

### Test A: No Camera
1. Device without camera
2. Click verification button
3. Expected: Error "No camera found"

### Test B: Camera Denied
1. Deny camera permission
2. Expected: Error "Camera permission denied"

### Test C: Poor Lighting
1. Very dark room
2. Expected: May fail face detection OR low confidence
3. Should prompt retry

### Test D: Multiple Faces
1. Two people in frame
2. Expected: Uses first detected face
3. May work but confidence varies

---

## ✅ Success Criteria

### UI Checks
- [ ] Gender dropdown completely removed
- [ ] AI verification button always visible and enabled
- [ ] No manual gender selection anywhere
- [ ] Clean, intuitive flow

### Functionality Checks
- [ ] AI verification required for submission
- [ ] Confidence threshold (50%) enforced
- [ ] Hidden inputs properly populated
- [ ] Database stores all AI metadata
- [ ] Retry works correctly
- [ ] Cancel works correctly

### Security Checks
- [ ] DevTools bypass prevented by server
- [ ] Database constraint enforces AI verification
- [ ] No way to manually set gender
- [ ] Verification status immutable after save

### Database Checks
- [ ] `gender_verified_by_ai` = TRUE
- [ ] `gender_confidence` >= 50.0
- [ ] `gender_verified_at` timestamp present
- [ ] `is_profile_complete` constraint works

---

## 🐛 Common Issues

### Issue 1: "Gender dropdown still visible"
**Solution:** Hard refresh (Cmd+Shift+R / Ctrl+Shift+R)

### Issue 2: "Submit works without AI verification"
**Solution:** 
- Check SQL migration applied
- Check constraint exists
- Check client-side validation code

### Issue 3: "Models not loading"
**Solution:**
- Check internet connection
- Check CDN scripts in HTML
- Clear browser cache

### Issue 4: "Face not detected"
**Solution:**
- Improve lighting
- Face camera directly
- Remove obstructions

### Issue 5: "Low confidence always"
**Solution:**
- Better lighting
- Clearer face view
- Different angle
- Expected for some faces

---

## 📝 Final Verification

After all tests pass:

```sql
-- Check all profiles have AI verification
SELECT 
    COUNT(*) as total_profiles,
    COUNT(*) FILTER (WHERE gender_verified_by_ai = TRUE) as ai_verified,
    AVG(gender_confidence) as avg_confidence,
    MIN(gender_confidence) as min_confidence,
    MAX(gender_confidence) as max_confidence
FROM profiles
WHERE is_profile_complete = TRUE;
```

Expected:
- [ ] ✅ All complete profiles have `gender_verified_by_ai = TRUE`
- [ ] ✅ All have `gender_confidence >= 50.0`
- [ ] ✅ Average confidence: 60-80%
- [ ] ✅ No profiles without AI verification

---

## 🎉 Completion

When all tests pass:
✅ **AI-Only Gender Detection is working correctly!**

### What to monitor in production:
1. Average confidence levels
2. Retry rates (how many users retry)
3. Verification failure rates
4. User feedback on accuracy

### Recommended improvements:
- Fine-tune confidence threshold based on data
- Add better lighting guidance
- Improve gesture detection accuracy
- Consider adding ID verification fallback
