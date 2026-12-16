# 🧪 TEST WASM Backend Fix NOW

## ✅ Fix Applied - Vite Reloaded Changes

**URL**: http://localhost:8001/profile.html

---

## What Was Fixed

### Root Cause
- open-face-liveness **REQUIRES** TensorFlow.js WASM backend (hardcoded)
- Previous fix tried to use WebGL for face-api → CONFLICT
- TensorFlow.js has ONE global backend per page
- Solution: Both libraries share SAME WASM backend from local files

### Key Changes
1. ✅ Configure liveness to use local WASM: `/open-face-liveness/vendor/tfjs-wasm/`
2. ✅ Load liveness FIRST (initializes WASM)
3. ✅ face-api.js uses SAME WASM backend
4. ✅ Sequential loading (not parallel)

---

## Critical Test: Backend Type

### Before Starting
Open DevTools (F12) → Console

### After Clicking "AI Gender Verification"

**Look for these exact lines**:
```
[Stage 1] TensorFlow.js backend (after liveness): wasm
[Stage 1] Current TensorFlow.js backend: wasm
[Stage 1] Using shared TensorFlow.js backend: wasm
```

**KEY CHECK**: All three should say "wasm", NOT "webgl" or "cpu"!

### Verify in Console
```javascript
faceapi.tf.getBackend()
```

**Expected**: Returns `"wasm"`  
**NOT**: "webgl", "cpu", or undefined

---

## Network Tab Check

Switch to Network tab, filter: "wasm"

### ✅ Should Load (Status 200)
- `/open-face-liveness/vendor/tfjs-wasm/tfjs-backend-wasm.wasm`
- `/open-face-liveness/vendor/tfjs-wasm/tfjs-backend-wasm-simd.wasm`

### ❌ Should NOT See
- ❌ WASM files from `cdn.jsdelivr.net`
- ❌ 404 errors on any WASM files
- ❌ Requests to jsDelivr for WASM

---

## Full Workflow Test

### 1. Fill Form
- Name: (your name)
- DOB: (18+ years old)

### 2. Click "AI Gender Verification"

Watch console for loading sequence:

```
[Stage 1] Initializing camera...
[Stage 1] ✓ Camera initialized
[Stage 1] Loading models in correct order: liveness first, then face-api...
[Stage 1] Loading open-face-liveness models...
```

**WAIT** - This takes 3-5 seconds for model loading

```
[Stage 1] ✓ Liveness models loaded
[Stage 1] TensorFlow.js backend (after liveness): wasm  ← CHECK THIS!
[Stage 1] Loading face-api.js models...
[Stage 1] Current TensorFlow.js backend: wasm  ← CHECK THIS!
[Stage 1] ✓ Face-api.js models loaded
[Stage 1] Using shared TensorFlow.js backend: wasm  ← CHECK THIS!
```

### 3. Stage 2: Liveness Challenges

**Follow on-screen instructions**:
- "Turn your head left" → DO IT
- "Turn your head right" → DO IT
- "Open your mouth" → DO IT

**Console should show**:
```
[Stage 2] Starting liveness detection...
[Stage 2] Liveness progress: ...
[Stage 2] spoof: {
  averageRealScore: 0.85,
  averagePaperScore: 0.08,
  averageScreenScore: 0.07
}
[Stage 2] ✓ Liveness check PASSED
```

### 4. Stage 3: Gender Detection

**Console should show**:
```
[Stage 3] Starting gender estimation...
[Stage 3] Frame 1: male (97.3%)
[Stage 3] Frame 2: male (98.1%)
[Stage 3] ✓ Gender estimation complete: {
  gender: 'male',
  probability: 0.981
}
```

**Key**: Values change per frame (not hardcoded)

### 5. UI Result

Should display:
- ✅ Gender: Male or Female
- ✅ Confidence: XX%
- ✅ Liveness: XX% real
- ✅ "✅ Verification Complete"

---

## Success Criteria

✅ The fix works if:

1. **Console shows "wasm" backend** (all 3 log lines)
2. **No 404 errors** in Network tab
3. **WASM loads from local** `/open-face-liveness/vendor/`
4. **Liveness loads successfully** (Stage 1 complete)
5. **Face-api loads successfully** (Stage 1 complete)
6. **Liveness runs** (Stage 2 complete, spoof scores shown)
7. **Gender runs** (Stage 3 complete, frame-by-frame inference)
8. **UI shows results** (actual values, not "—")

---

## If Stage 1 Still Fails

### Check: Is WASM loading from CDN?

**Network tab**, filter "wasm":
- If you see requests to `cdn.jsdelivr.net` → Fix didn't apply, hard refresh
- Should ONLY see `/open-face-liveness/vendor/` paths

### Check: Backend type

```javascript
faceapi.tf.getBackend()
```

- If returns "webgl" or "cpu" → Wrong backend, face-api initialized first
- Should return "wasm" → Correct!

### Check: WASM files exist

```bash
ls -la public/open-face-liveness/vendor/tfjs-wasm/
```

Should show 3 WASM files. If missing:
```bash
npx open-face-liveness init public/open-face-liveness
```

### Check: Loading order

Console should show:
1. Camera init
2. **Liveness loads** ← FIRST
3. **Face-api loads** ← SECOND

If reversed, the fix didn't apply.

---

## Common Errors - What They Mean

### ❌ "Unable to initialize TensorFlow.js WASM backend"
**Cause**: WASM files not found or wrong path  
**Check**: Network tab for 404s, verify `tfjsWasmBaseUrl` set

### ❌ "WASM kernels registered multiple times"
**Cause**: Backend initialized twice (conflict)  
**Check**: Loading order, should be sequential not parallel

### ❌ 404 on WASM from jsDelivr
**Cause**: Still trying to load from CDN instead of local  
**Check**: Hard refresh browser, verify config has `tfjsWasmBaseUrl`

### ✅ "Using shared TensorFlow.js backend: wasm"
**Success**: Both libraries sharing one WASM backend!

---

## Performance Expectations

| Stage | Time |
|-------|------|
| Model loading | 3-5 seconds |
| Liveness challenges | 10-20 seconds (user-dependent) |
| Gender detection | 1-2 seconds |
| **Total** | **~15-25 seconds** |

---

## Anti-Spoofing Tests

### Test A: Live Face
- Expected: realScore > 0.7 → PASS ✅

### Test B: Printed Photo
- Expected: paperScore > realScore → FAIL ❌

### Test C: Phone Screen
- Expected: screenScore > realScore → FAIL ❌

---

## Quick Verification Script

**Run in browser console** after Stage 1 completes:

```javascript
// Check backend
console.log('Backend:', faceapi.tf.getBackend());
// Should output: "Backend: wasm"

// Check both libraries loaded
console.log('Liveness loaded:', window.UnifiedVerification ? 'Yes' : 'No');
console.log('Face-api loaded:', typeof faceapi !== 'undefined' ? 'Yes' : 'No');
```

---

## Final Checklist

After ONE complete test run:

- [ ] Console shows backend: "wasm" (3 times)
- [ ] No WASM 404 errors
- [ ] WASM loads from `/open-face-liveness/vendor/`
- [ ] Liveness models load
- [ ] Face-api models load
- [ ] Liveness challenges work
- [ ] Spoof scores shown (real/paper/screen)
- [ ] Gender detection works
- [ ] Frame-by-frame inference shown
- [ ] Results displayed in UI
- [ ] Can save to Supabase

---

**🎯 Goal**: See "Using shared TensorFlow.js backend: wasm" in console!

**Test Now**: http://localhost:8001/profile.html

**Key Success**: Backend type is "wasm" for both libraries, no CDN 404s
