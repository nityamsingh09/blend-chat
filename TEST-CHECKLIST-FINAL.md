# ✅ Final Test Checklist - WASM Fix Verification

## Pre-Test Setup

✅ Vite server running on port 8001
✅ Changes applied and auto-reloaded
✅ WASM files exist in `/public/open-face-liveness/vendor/tfjs-wasm/`

**URL**: http://localhost:8001/profile.html

---

## Test Procedure

### Step 1: Hard Refresh Browser

**IMPORTANT**: Clear cached scripts

**Windows/Linux**: `Ctrl + Shift + R`  
**Mac**: `Cmd + Shift + R`

---

### Step 2: Open DevTools

Press `F12` or Right-click → Inspect

---

### Step 3: Check Console on Page Load

**Look for these exact messages**:

```
✅ [WASM Init] Configuring TensorFlow.js WASM paths for face-api.js...
✅ [WASM Init] ✓ Configured via faceapi.tf.wasm.setWasmPaths()
✅ [WASM Init] WASM files will be loaded from: /open-face-liveness/vendor/tfjs-wasm/
```

**If you see**:
```
❌ [WASM Init] ✗ No setWasmPaths method found!
```
→ Check what methods ARE available (will be logged)

**If you don't see any [WASM Init] messages**:
→ Inline script didn't run, check profile.html

---

### Step 4: Switch to Network Tab

1. Click **Network** tab in DevTools
2. Type `wasm` in the filter box
3. Click the 🚫 clear icon to clear existing requests

---

### Step 5: Fill Form

- **Name**: Enter your name
- **Date of Birth**: Enter DOB (must be 18+)

---

### Step 6: Click "AI Gender Verification"

Watch the Network tab closely!

---

### Step 7: Verify WASM Requests

**✅ CORRECT (What you should see)**:

| Request URL | Status | Size |
|-------------|--------|------|
| `/open-face-liveness/vendor/tfjs-wasm/tfjs-backend-wasm.wasm` | 200 | 304 KB |
| `/open-face-liveness/vendor/tfjs-wasm/tfjs-backend-wasm-simd.wasm` | 200 | 415 KB |

**❌ WRONG (If fix didn't work)**:

| Request URL | Status |
|-------------|--------|
| `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/dist/tfjs-backend-wasm-simd.wasm` | 404 |

---

### Step 8: Verify Model Loading

**Console should show**:

```
[Stage 1] Loading open-face-liveness models...
[Stage 1] ✓ Liveness models loaded
[Stage 1] Loading face-api.js models...
[Stage 1] ✓ Face-api.js models loaded
```

**NO errors** about "Unable to initialize WASM backend"

---

### Step 9: Complete Liveness Challenges

**Follow on-screen instructions**:
- Turn head left
- Turn head right
- Open mouth
- etc.

**Console should show**:
```
[Stage 2] Starting liveness detection...
[Stage 2] spoof: { averageRealScore: 0.85, ... }
[Stage 2] ✓ Liveness check PASSED
```

---

### Step 10: Verify Gender Detection

**Console should show**:
```
[Stage 3] Starting gender estimation...
[Stage 3] Frame 1: male (97.3%)
[Stage 3] Frame 2: male (98.1%)
[Stage 3] ✓ Gender estimation complete
```

**UI should display**:
- ✅ Gender: Male or Female
- ✅ Confidence: XX%
- ✅ Liveness: XX% real

---

## Success Checklist

After completing the test, verify ALL of these:

- [ ] **Console shows [WASM Init] messages** on page load
- [ ] **[WASM Init] shows ✓ Configured** (not ✗ error)
- [ ] **Network tab: WASM loads from `/open-face-liveness/vendor/`**
- [ ] **Network tab: ALL WASM requests Status 200**
- [ ] **Network tab: NO requests to `cdn.jsdelivr.net` for WASM**
- [ ] **Network tab: NO 404 errors**
- [ ] **Console: Liveness models load successfully**
- [ ] **Console: Face-api models load successfully**
- [ ] **Console: Liveness detection shows spoof scores**
- [ ] **Console: Gender detection shows frame-by-frame inference**
- [ ] **UI: Results display (not "—" or blank)**
- [ ] **Complete workflow succeeds without errors**

---

## If ANY Item Fails

### Console shows "No setWasmPaths method"

**Check what's available**:
```javascript
// In browser console
console.log('TensorFlow methods:', Object.keys(faceapi.tf));
console.log('Has wasm?', 'wasm' in faceapi.tf);
console.log('setWasmPaths?', typeof faceapi.tf.wasm?.setWasmPaths);
```

**Report**: What methods ARE available

### Network tab shows CDN requests

**Possible causes**:
1. Browser cached old behavior → Hard refresh again
2. Inline script didn't run → Check console for [WASM Init]
3. Configuration didn't apply → Check timing

**Debug**:
```javascript
// In console BEFORE clicking verify
console.log('WASM configured?', faceapi.tf.wasm);
```

### Models fail to load

**Check which model fails**:
- If liveness fails → Check `/open-face-liveness/models/`
- If face-api fails → Check CDN connectivity

**Verify WASM loaded**:
```javascript
// In console AFTER models load
console.log('Backend:', faceapi.tf.getBackend());
// Should be: "wasm"
```

---

## Quick Verification Commands

**Run these in browser console**:

### Check WASM Configuration
```javascript
console.log('face-api loaded?', typeof faceapi !== 'undefined');
console.log('TensorFlow exposed?', typeof faceapi.tf !== 'undefined');
console.log('WASM module?', typeof faceapi.tf.wasm);
```

### Check Backend After Loading
```javascript
console.log('Current backend:', faceapi.tf.getBackend());
// Expected: "wasm"
```

### Direct WASM File Test
```javascript
// Test if WASM file is accessible
fetch('/open-face-liveness/vendor/tfjs-wasm/tfjs-backend-wasm.wasm')
  .then(r => console.log('WASM accessible:', r.status === 200))
  .catch(e => console.error('WASM not accessible:', e));
```

---

## Expected Timeline

| Stage | Duration |
|-------|----------|
| Model loading | 3-5 seconds |
| Liveness challenges | 10-20 seconds |
| Gender detection | 1-2 seconds |
| **Total** | **15-25 seconds** |

---

## Final Report Template

After testing, fill this out:

```
✅ / ❌  Console shows [WASM Init] on page load
✅ / ❌  WASM configuration successful
✅ / ❌  Network: WASM loads from local (Status 200)
✅ / ❌  Network: NO CDN requests for WASM
✅ / ❌  Liveness models load
✅ / ❌  Face-api models load
✅ / ❌  Liveness detection works
✅ / ❌  Gender detection works
✅ / ❌  Complete workflow succeeds

Actual WASM URL(s) loaded from Network tab:
-

Any 404 errors:
-

Backend type: (run `faceapi.tf.getBackend()`)
-

Additional notes:
-
```

---

**🎯 PRIMARY SUCCESS METRIC**

Network tab filtered by "wasm" shows:
```
✅ /open-face-liveness/vendor/tfjs-wasm/tfjs-backend-wasm.wasm - Status 200
❌ NO requests to cdn.jsdelivr.net
```

---

**Test Now**: http://localhost:8001/profile.html

**Key Action**: Hard refresh (Ctrl+Shift+R), then follow checklist
