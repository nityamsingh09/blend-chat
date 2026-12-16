# Liveness Integration Test Checklist

## Pre-Test Setup

```bash
cd "/Users/nityam/Downloads/Bliend Chat"
python3 -m http.server 8000
```

**URL**: http://localhost:8000/profile.html

## Quick Test Procedure

### ✅ Test 1: Normal Flow (Live Face)
- [ ] Fill in Name field
- [ ] Fill in Date of Birth (make sure 18+)
- [ ] Click "AI Gender Verification" button
- [ ] Allow camera access when prompted
- [ ] **Follow all on-screen liveness instructions**:
  - [ ] Turn head left (when prompted)
  - [ ] Turn head right (when prompted)  
  - [ ] Open mouth (when prompted)
  - [ ] Other challenges as shown
- [ ] Wait for liveness to complete
- [ ] Wait for gender detection to complete
- [ ] Verify result shows:
  - [ ] Detected gender (Male/Female)
  - [ ] Confidence percentage (should be >50%)
  - [ ] "✅ Verification Complete" status
  - [ ] Liveness real score shown
- [ ] Click "Accept Result"
- [ ] Verify data is saved to form

**Expected Time**: 15-25 seconds
**Expected Result**: SUCCESS ✅

### ❌ Test 2: Photo Spoofing
- [ ] Print a clear photo of a face OR display on tablet
- [ ] Hold photo/tablet in front of camera
- [ ] Click "AI Gender Verification"
- [ ] Verify system detects spoofing:
  - [ ] Shows "Spoofing detected" message
  - [ ] Shows Paper/Screen score > Real score
  - [ ] Gender detection does NOT run
  - [ ] Shows retry button

**Expected Result**: BLOCKED ❌

### ❌ Test 3: Incomplete Challenges
- [ ] Start verification with live face
- [ ] Do NOT follow liveness instructions (keep head still)
- [ ] Verify system shows:
  - [ ] "Please complete all liveness challenges" message
  - [ ] Shows X/Y challenges completed
  - [ ] Shows retry button

**Expected Result**: BLOCKED ❌

### ⚠️ Test 4: Poor Conditions
- [ ] Try in very dark room
- [ ] Try with face partially out of frame
- [ ] Try with sunglasses on
- [ ] Verify clear error messages shown

**Expected Result**: FAIL with helpful message ⚠️

## Console Monitoring

Open browser DevTools (F12) and watch console for:

```
[Stage 1] ✓ Camera initialized
[Stage 1] ✓ Liveness models loaded
[Stage 1] ✓ Face-api.js models loaded
[Stage 2] Liveness progress: ...
[Stage 2] ✓ Liveness check PASSED
[Stage 3] Frame 1: male (97.3%)
[Stage 3] ✓ Gender estimation complete
✅ Full verification result: { success: true }
```

## Common Errors to Watch For

### ❌ Module Loading Errors
```
Cannot find module 'open-face-liveness'
```
**Fix**: Check import map in profile.html, verify node_modules accessible

### ❌ Asset Loading Errors (404)
```
GET /open-face-liveness/model.tflite 404
```
**Fix**: Run `npx open-face-liveness init public/open-face-liveness`

### ❌ Camera Permission Denied
```
NotAllowedError: Permission denied
```
**Fix**: Allow camera in browser settings, reload page

### ❌ No Face Detected
```
[Stage 2] ✗ Liveness check FAILED: No face detected
```
**Fix**: Ensure face is clearly visible, centered, well-lit

## Success Criteria

✅ **All tests must**:
1. Load models successfully (no 404 errors)
2. Access camera successfully
3. Display clear status messages
4. Block spoofing attempts (photo/screen)
5. Require liveness challenges completion
6. Only run gender detection after liveness passes
7. Save correct data to Supabase

## Network Tab Checks

In DevTools Network tab, verify:

- [ ] `/node_modules/open-face-liveness/dist/index.js` - Status 200
- [ ] `/open-face-liveness/*.tflite` or `/open-face-liveness/*.bin` - Status 200 (multiple files)
- [ ] `/open-face-liveness/tfjs-backend-wasm.wasm` - Status 200
- [ ] `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/*` - Status 200 (multiple files)

**Total requests**: ~15-20 model files
**Total bandwidth**: ~20-27 MB (first load), ~0 MB (cached)

## Performance Benchmarks

| Stage | Expected Time |
|-------|---------------|
| Model Loading | 2-5 seconds |
| Liveness Detection | 10-20 seconds |
| Gender Detection | 1-2 seconds |
| **Total** | **15-25 seconds** |

If significantly slower:
- Check network speed (models downloading)
- Check CPU usage (inference)
- Try in Chrome/Edge (best WASM performance)

## Troubleshooting Quick Reference

| Issue | Likely Cause | Quick Fix |
|-------|--------------|-----------|
| Blank video feed | Camera permission denied | Allow camera in browser settings |
| 404 on assets | Assets not copied | Run `npx open-face-liveness init public/open-face-liveness` |
| Module import error | Import map issue | Verify `<script type="importmap">` in HTML |
| Liveness always fails | Not following instructions | Follow on-screen prompts exactly |
| High paper/screen score on live face | Lighting issue | Move to natural/even lighting |
| Low gender confidence | Poor face visibility | Ensure face is clear, centered, well-lit |

## Sign-Off

After completing all tests:

- [ ] ✅ Live face verification works end-to-end
- [ ] ❌ Photo spoofing is blocked
- [ ] ❌ Screen spoofing is blocked
- [ ] ⚠️ Error handling is clear and helpful
- [ ] 📊 Performance is acceptable (< 30 seconds)
- [ ] 🔒 Data is saved correctly to Supabase
- [ ] 📱 Works in Chrome/Edge (primary browsers)

**Tested by**: _______________
**Date**: _______________
**Result**: PASS / FAIL / PARTIAL

**Notes**:
