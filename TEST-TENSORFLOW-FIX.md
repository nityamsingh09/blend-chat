# 🧪 TEST TensorFlow.js Backend Fix

## ✅ Vite Server Running

**URL**: http://localhost:8001/profile.html

Vite has automatically reloaded the changes!

---

## Quick Test - 5 Minutes

### 1. Open Browser
http://localhost:8001/profile.html

### 2. Open DevTools (F12)
Press F12 or right-click → Inspect

### 3. Watch Console Tab

**You should see**:
```
[Stage 1] Initializing TensorFlow.js backend for face-api.js...
[Stage 1] ✓ TensorFlow.js WebGL backend initialized
```

**OR** (if WebGL unavailable):
```
[Stage 1] WebGL backend failed: ...
[Stage 1] ✓ TensorFlow.js CPU backend initialized (fallback)
```

**Key Check**: Look for "webgl" or "cpu" - **NOT "wasm"**

### 4. Check Network Tab

Switch to Network tab, reload page if needed.

**Filter**: Search for "wasm"

**Expected**: 
- ✅ WASM files from `/open-face-liveness/vendor/` (Status 200) ← open-face-liveness only
- ❌ NO WASM files from jsDelivr CDN
- ❌ NO 404 errors on `tfjs-backend-wasm.wasm`

**If you see face-api.js trying to load WASM from CDN** → Fix didn't apply, reload page

### 5. Fill Form and Test
1. Enter name
2. Enter DOB (18+)
3. Click "AI Gender Verification"

### 6. Watch Stage 1 (Model Loading)

**Console should show**:
```
[Stage 1] ✓ Camera initialized
[Stage 1] ✓ Liveness models loaded
[Stage 1] Loading face-api.js models...
[Stage 1] Initializing TensorFlow.js backend for face-api.js...
[Stage 1] ✓ TensorFlow.js WebGL backend initialized
[Stage 1] Loading face-api.js model files...
[Stage 1] ✓ Face-api.js models loaded
[Stage 1] Using TensorFlow.js backend: webgl
```

**Check**: Last line shows backend type!

### 7. Test Stage 2 (Liveness)

Follow on-screen instructions:
- Turn head left
- Turn head right
- Open mouth

**Console should show**:
```
[Stage 2] Starting liveness detection...
[Stage 2] Liveness progress: Turn your head left
[Stage 2] spoof: {
  averageRealScore: 0.85,
  averagePaperScore: 0.08,
  averageScreenScore: 0.07
}
[Stage 2] ✓ Liveness check PASSED
```

### 8. Test Stage 3 (Gender)

**Console should show**:
```
[Stage 3] Starting gender estimation...
[Stage 3] Frame 1: male (97.3%)
[Stage 3] Frame 2: male (98.1%)
[Stage 3] ✓ Gender estimation complete: {
  gender: 'male',
  probability: 0.981,
  ...
}
```

**Key Check**: Values change per frame (not hardcoded!)

### 9. Verify UI

Result display should show:
- ✅ Gender: Male or Female (from actual inference)
- ✅ Confidence: XX% (from actual inference)
- ✅ Liveness: XX% real (from actual inference)
- ✅ "Verification Complete! ✅"

---

## Success Checklist

After one complete test run, check:

- [ ] ✅ No "Failed to initialize TensorFlow.js" errors
- [ ] ✅ No 404 on WASM files from CDN
- [ ] ✅ Console shows backend type (webgl or cpu)
- [ ] ✅ open-face-liveness loads successfully
- [ ] ✅ face-api.js loads successfully
- [ ] ✅ Liveness runs and shows spoof scores
- [ ] ✅ Gender detection runs and shows frame-by-frame results
- [ ] ✅ UI displays actual model outputs (not hardcoded)

---

## Verify Backend Type

**Run in browser console** (after models load):

```javascript
faceapi.tf.getBackend()
```

**Expected**: Returns `"webgl"` or `"cpu"`  
**NOT**: `"wasm"` ← This was causing 404 errors!

---

## Expected Network Requests

### ✅ Should Load (Status 200)

**open-face-liveness** (local):
- `/open-face-liveness/models/*.tflite`
- `/open-face-liveness/models/*.bin`
- `/open-face-liveness/models/*.json`
- `/open-face-liveness/vendor/tfjs-wasm/*.wasm` ← Local WASM OK!

**face-api.js** (CDN):
- `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/*.bin`
- `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/*.json`

### ❌ Should NOT Load

- ❌ `https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-wasm/dist/*.wasm`
- ❌ Any WASM files from jsDelivr for face-api.js
- ❌ 404 errors on any files

---

## If Something Goes Wrong

### Error: "Failed to initialize TensorFlow.js backend"

**Check console for**:
```
WebGL backend failed: ...
CPU backend also failed: ...
```

**Solution**:
1. Enable hardware acceleration in browser
2. Try different browser (Chrome recommended)
3. Update browser to latest version

### Error: Still seeing 404 on WASM from CDN

**Possible causes**:
- Page cached, didn't reload properly
- Changes didn't apply

**Solution**:
```bash
# Hard refresh browser
Ctrl+Shift+R (Windows/Linux)
Cmd+Shift+R (Mac)

# Or clear Vite cache and restart
rm -rf node_modules/.vite
npm run dev
```

### Error: "Liveness model loading failed"

This is **separate** from TensorFlow.js backend.

**Check**:
```bash
ls -la public/open-face-liveness/models/
```

**Should show** MiniFASNet models.

**If missing**:
```bash
npx open-face-liveness init public/open-face-liveness
```

### Error: Gender detection shows same values every time

**Verify inference is running**:

Check console for:
```
[Stage 3] Frame 1: male (97.3%)
[Stage 3] Frame 2: male (98.1%)  ← Different value = real inference
```

If values are identical across all frames → Check for hardcoding (shouldn't happen with this fix).

---

## Component Failure Messages

If you see errors like:

```
❌ Failed at: face-api-models
Face-api.js model loading failed: Network error
```

This shows **which component failed**:
- `camera` - Camera access issue
- `liveness-models` - open-face-liveness loading failed
- `face-api-models` - face-api.js loading failed
- `liveness-detection` - Liveness check failed (spoofing or incomplete)
- `gender-estimation` - Gender detection failed

**Better debugging!**

---

## Performance Expectations

### WebGL Backend (Preferred)
- Model loading: 2-3 seconds
- Liveness: 10-20 seconds (user-dependent)
- Gender per frame: 10-20ms ✅ Fast
- **Total**: ~15-25 seconds

### CPU Backend (Fallback)
- Model loading: 3-5 seconds
- Liveness: 10-20 seconds (user-dependent)
- Gender per frame: 50-100ms ⚠️ Slower
- **Total**: ~20-30 seconds

Both are acceptable!

---

## Anti-Spoofing Tests

### Test A: Live Face
- Expected: realScore > 0.7, PASS ✅

### Test B: Printed Photo
- Expected: paperScore > realScore, FAIL ❌

### Test C: Phone Screen
- Expected: screenScore > realScore, FAIL ❌

---

## Final Verification

After successful test:

1. **Backend Check**:
   ```javascript
   faceapi.tf.getBackend()  // "webgl" or "cpu"
   ```

2. **Network Check**:
   - No 404 errors
   - No WASM from CDN for face-api.js

3. **Console Check**:
   - Both model systems loaded
   - Actual inference outputs shown
   - No initialization errors

4. **Workflow Check**:
   - Liveness runs first
   - Gender runs only after liveness passes
   - Results save to Supabase

---

**🎯 Goal**: Complete one successful workflow with no TensorFlow.js errors!

**Test Now**: http://localhost:8001/profile.html

**Watch For**: Backend type logged in console
