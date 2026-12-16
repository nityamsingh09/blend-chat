# 🚀 TEST NOW - Module Resolution Fixed

## ✅ Vite Dev Server is Running

**URL**: http://localhost:8001/profile.html

(Port 8001 because 8000 was in use)

## What Was Fixed

### Problem
```
Failed to resolve module specifier "xstate". 
Relative references must start with either "/", "./", or "../".
```

### Root Cause
- `open-face-liveness` imports `xstate` as a bare module specifier
- Browsers can't resolve `import { createActor } from 'xstate'` without a bundler
- Import maps would require mapping xstate + all transitive dependencies

### Solution
- ✅ Installed Vite (modern build tool)
- ✅ Vite handles module resolution automatically
- ✅ All dependencies resolved correctly

## Test Procedure

### 1. Open Browser
Navigate to: **http://localhost:8001/profile.html**

### 2. Open DevTools (F12)
Watch the Console tab for:
```
[Stage 1] Initializing camera...
[Stage 1] ✓ Camera initialized
[Stage 1] Loading open-face-liveness models...
[Stage 1] ✓ Liveness models loaded
[Stage 1] Enabled checks: ['face', 'liveness', 'spoof']
[Stage 1] Loading face-api.js models...
[Stage 1] ✓ Face-api.js models loaded
```

### 3. Fill Form
- Enter your name
- Enter date of birth (18+ required)

### 4. Click "AI Gender Verification"
- Camera should open
- Loading message appears

### 5. Follow Liveness Instructions
Watch for on-screen instructions:
- "Turn your head left" ← **DO THIS**
- "Turn your head right" ← **DO THIS**
- "Open your mouth" ← **DO THIS**

**This proves you're a live person, not a photo!**

### 6. Watch Console for Liveness
```
[Stage 2] Starting liveness detection...
[Stage 2] Liveness progress: { 
  phase: 'active', 
  instruction: 'Turn your head left',
  currentChallenge: 'head_pan_left',
  completedChallenges: []
}
[Stage 2] Liveness progress: {
  phase: 'active',
  instruction: 'Turn your head right',
  currentChallenge: 'head_pan_right',
  completedChallenges: ['head_pan_left']
}
[Stage 2] Liveness verification complete: {
  face: { ... },
  liveness: { completedChallenges: [...], ... },
  spoof: { 
    averageRealScore: 0.89,
    averagePaperScore: 0.03,
    averageScreenScore: 0.08,
    sampleCount: 15
  }
}
[Stage 2] ✓ Liveness check PASSED
```

**Key Check**: Look for `spoof` scores!
- `averageRealScore` should be **high** (0.7-0.95)
- `averagePaperScore` should be **low** (0.0-0.2)
- `averageScreenScore` should be **low** (0.0-0.2)

**This proves MiniFASNet anti-spoofing is running!**

### 7. Watch Gender Detection
```
[Stage 3] Starting gender estimation...
[Stage 3] Frame 1: male (97.3%)
[Stage 3] Frame 2: male (98.1%)
[Stage 3] ✓ Gender estimation complete: {
  gender: 'male',
  probability: 0.981,
  age: 28,
  frames: 2,
  model: 'face-api.js ageGenderNet'
}
```

### 8. Verify Results
UI should show:
- ✅ Gender: Male or Female
- ✅ Confidence: XX%
- ✅ Liveness: XX% real
- ✅ Status: "Verification Complete! ✅"

### 9. Accept and Submit
- Click "Accept Result"
- Click "Submit Profile"
- Data should save to Supabase

## Network Tab Verification

Open DevTools Network tab and check:

### ✅ Should Load Successfully (Status 200)
- `unified-verification.js` - Your integration code
- `index.js` - open-face-liveness entry point
- `xstate.cjs.mjs` - State machine library (THIS WAS THE ERROR BEFORE!)
- `verification-session.js` - Liveness session logic
- Multiple `.tflite` or `.bin` files - MiniFASNet models
- `tfjs-backend-wasm.wasm` - TensorFlow.js WASM runtime
- face-api.js models from CDN

### ❌ Should NOT See
- 404 errors
- "Failed to resolve module specifier" errors
- CORS errors
- Module import errors

## Anti-Spoofing Tests

### Test A: Live Face (Should PASS)
1. Use your real face
2. Follow liveness instructions
3. **Expected Console Output**:
   ```
   spoof: {
     averageRealScore: 0.85-0.95 ← HIGH
     averagePaperScore: 0.0-0.1   ← LOW
     averageScreenScore: 0.0-0.1  ← LOW
   }
   [Stage 2] ✓ Liveness check PASSED
   ```
4. **Expected UI**: ✅ Verification Complete

### Test B: Printed Photo (Should FAIL)
1. Print a clear photo of a face
2. Hold it in front of camera
3. **Expected Console Output**:
   ```
   spoof: {
     averageRealScore: 0.1-0.3    ← LOW
     averagePaperScore: 0.7-0.9   ← HIGH
     averageScreenScore: 0.0-0.1  ← LOW
   }
   [Stage 2] ✗ Liveness check FAILED: Spoofing detected
   ```
4. **Expected UI**: ❌ "This appears to be a photo"

### Test C: Phone/Tablet Screen (Should FAIL)
1. Display a photo on another device
2. Point camera at that screen
3. **Expected Console Output**:
   ```
   spoof: {
     averageRealScore: 0.1-0.3    ← LOW
     averagePaperScore: 0.0-0.1   ← LOW
     averageScreenScore: 0.7-0.9  ← HIGH
   }
   [Stage 2] ✗ Liveness check FAILED: Spoofing detected
   ```
4. **Expected UI**: ❌ "This appears to be a screen"

## Success Checklist

After testing, verify:

- [ ] ✅ No "Failed to resolve module specifier" error
- [ ] ✅ xstate loads successfully (check Network tab)
- [ ] ✅ open-face-liveness initializes without errors
- [ ] ✅ Liveness challenges appear on screen
- [ ] ✅ Console shows `spoof` object with real/paper/screen scores
- [ ] ✅ MiniFASNet inference is running (spoof scores change each frame)
- [ ] ✅ Live face passes (realScore > 0.7)
- [ ] ✅ Photo fails (paperScore > realScore)
- [ ] ✅ Screen fails (screenScore > realScore)
- [ ] ✅ Gender detection runs after liveness passes
- [ ] ✅ Data saves to Supabase

## If Issues Occur

### xstate still not found
```bash
# Stop server (Ctrl+C)
# Clear cache
rm -rf node_modules/.vite
# Restart
npm run dev
```

### Models 404
```bash
# Re-copy assets
npx open-face-liveness init public/open-face-liveness
```

### Liveness always fails
- Ensure face is centered and visible
- Use good, even lighting
- Follow instructions exactly (turn head, open mouth)
- Don't wear sunglasses or hat

### Spoof scores not appearing
- Check console for model loading errors
- Verify MiniFASNet models exist: `ls public/open-face-liveness/models/`
- Check Network tab for 404s on `.tflite` files

### Camera permission denied
- Allow camera in browser settings
- Try Chrome/Edge (best support)
- Reload page

## Commands Reference

```bash
# Start dev server (do this now)
npm run dev

# Stop server
Ctrl+C

# Clear cache and restart
rm -rf node_modules/.vite && npm run dev

# Verify assets
ls -la public/open-face-liveness/models/
ls -la public/open-face-liveness/vendor/tfjs-wasm/
```

## What Changed

| Before | After |
|--------|-------|
| ❌ Import error on xstate | ✅ Vite resolves automatically |
| `python3 -m http.server 8000` | `npm run dev` |
| Import map in HTML | Vite handles all imports |
| Manual module resolution | Automatic bundling |

## Files Changed

1. ✅ `package.json` - Added Vite, scripts
2. ✅ `vite.config.js` - NEW - Vite config
3. ✅ `profile.html` - Removed import map
4. ✅ `.gitignore` - NEW - Ignore build files

**All other files unchanged** - no changes to your core logic!

## URL to Test

**http://localhost:8001/profile.html**

## Expected Timeline

| Stage | Time |
|-------|------|
| Models load | 2-5 seconds |
| Liveness challenges | 10-20 seconds |
| Gender detection | 1-2 seconds |
| **Total** | **15-25 seconds** |

---

**🚀 Ready to test!**

Open: http://localhost:8001/profile.html

Watch console for `spoof` scores to confirm MiniFASNet is working!
