# 🚀 START TESTING NOW

## Quick Start - 3 Commands

```bash
cd "/Users/nityam/Downloads/Bliend Chat"
python3 -m http.server 8000
```

Then open: **http://localhost:8000/profile.html**

---

## What to Expect

### 1️⃣ Fill Form
- Enter your name
- Enter date of birth (must be 18+)

### 2️⃣ Click "AI Gender Verification"
- Camera opens
- Loading message appears (3-5 seconds)

### 3️⃣ Follow On-Screen Instructions
You'll see messages like:
- "Turn your head left" ← **DO THIS**
- "Turn your head right" ← **DO THIS**
- "Open your mouth" ← **DO THIS**

**This is the liveness check - it proves you're real!**

### 4️⃣ Wait for Results
- After challenges: "Analyzing gender..."
- Final result shows:
  - ✅ Gender detected (Male/Female)
  - ✅ Confidence percentage
  - ✅ Liveness: XX% real

### 5️⃣ Accept and Submit
- Click "Accept Result"
- Click "Submit Profile"
- Data saved to Supabase!

---

## 🧪 Quick Tests

### Test A: Normal (should work)
1. Use your real face
2. Follow all instructions
3. **Expected**: ✅ PASS

### Test B: Photo (should block)
1. Hold up a printed photo
2. Try verification
3. **Expected**: ❌ BLOCKED - "Spoofing detected: paper"

### Test C: Phone Screen (should block)
1. Display photo on phone/tablet
2. Point camera at it
3. **Expected**: ❌ BLOCKED - "Spoofing detected: screen"

---

## 🐛 If Something Goes Wrong

### Check Browser Console (F12)
Look for errors like:
- `Cannot find module` → Import map issue
- `404` on assets → Run `npx open-face-liveness init public/open-face-liveness`
- `Camera permission denied` → Allow camera in browser settings

### Common Issues

**Models not loading?**
```bash
# Re-run asset copy
npx open-face-liveness init public/open-face-liveness
```

**Camera not working?**
- Allow camera permission in browser
- Try Chrome/Edge (best support)
- Check if other apps are using camera

**Liveness always fails?**
- Make sure face is centered
- Use good lighting
- Follow instructions exactly
- Don't wear sunglasses

---

## 📊 Watch Console for Progress

You should see:
```
[Stage 1] ✓ Camera initialized
[Stage 1] ✓ Liveness models loaded
[Stage 1] ✓ Face-api.js models loaded
[Stage 2] Liveness progress: Turn your head left
[Stage 2] ✓ Liveness check PASSED
[Stage 3] Frame 1: male (97.3%)
[Stage 3] ✓ Gender estimation complete
```

---

## ✅ Success Looks Like

**In Browser:**
- No errors in console
- Video feed shows your face
- Instructions appear
- Results display with numbers (not "—")
- "✅ Verification Complete" message

**In Supabase:**
- New row in `profiles` table
- `gender` = male/female
- `gender_probability` = 0.5-1.0
- Optional: `liveness_verified` = true

---

## 🆘 Need Help?

1. **Read detailed docs**: `LIVENESS-INTEGRATION-GUIDE.md`
2. **Follow test checklist**: `LIVENESS-TEST-CHECKLIST.md`
3. **Check integration summary**: `INTEGRATION-COMPLETE.md`

---

## ⏱️ Expected Timing

| Step | Time |
|------|------|
| Load models | 3-5 seconds |
| Liveness challenges | 10-20 seconds |
| Gender detection | 1-2 seconds |
| **TOTAL** | **15-25 seconds** |

---

## 🎯 Goal

By the end of testing, you should have:
- ✅ Verified that live faces work
- ✅ Verified that photos are blocked
- ✅ Verified that screens are blocked
- ✅ Confirmed data saves to Supabase
- ✅ No errors in console

---

**Ready? Start the server and test now! 🚀**

```bash
python3 -m http.server 8000
```

Then open: http://localhost:8000/profile.html
