# Open-Face-Liveness Integration Guide

## Overview

Successfully integrated [open-face-liveness](https://github.com/abhigyaan-jha/open-face-liveness) library for browser-based liveness detection and anti-spoofing in the Blend Chat profile creation flow.

## Architecture

### Unified Workflow - Single Button

**ONE Button**: "AI Gender Verification"

**4 Stages**:
1. **Stage 1**: Camera initialization + Model loading (both libraries)
2. **Stage 2**: Liveness/Anti-spoofing detection (open-face-liveness)
3. **Stage 3**: Gender estimation (face-api.js) - **only if liveness passes**
4. **Stage 4**: Save to Supabase

## Installation

```bash
# Install package
npm install open-face-liveness

# Copy models and WASM files to public directory
npx open-face-liveness init public/open-face-liveness
```

This creates `/public/open-face-liveness/` with:
- TensorFlow.js WASM backend files
- Face detection models
- Face mesh models
- Liveness detection models
- Anti-spoofing models

## Files Created/Modified

### New Files
- `/js/unified-verification.js` - Main integration class combining both libraries
- `/public/open-face-liveness/` - Model and WASM assets (14 files)

### Modified Files
- `/profile.html`:
  - Added `<script type="importmap">` to map module imports
  - Updated script reference to use `unified-verification.js`
  - Completely rewrote button click handler for unified workflow
  - Added liveness result display in UI

## Technical Implementation

### Module Loading (No Bundler)

Using ES6 import maps to load the library without bundler:

```html
<script type="importmap">
{
    "imports": {
        "open-face-liveness": "/node_modules/open-face-liveness/dist/index.js"
    }
}
</script>
```

### UnifiedVerification Class

**Key Methods:**

1. `initializeCamera(videoElement)` - Request camera access
2. `loadLivenessModels()` - Load open-face-liveness with asset base URL
3. `loadFaceApiModels()` - Load face-api.js models from CDN
4. `performLivenessDetection(callbacks)` - Run liveness challenges
5. `analyzeLivenessResult(result)` - Parse and validate liveness results
6. `performGenderEstimation(callbacks)` - Run gender detection (only after liveness passes)
7. `performFullVerification(video, callbacks)` - Complete workflow

### Liveness Detection Flow

```javascript
const result = await client.start({
    video: videoElement,
    checks: {
        face: true,      // Face detection and alignment
        liveness: true,  // Active liveness challenges (head movements, mouth open)
        spoof: true,     // Anti-spoofing (detect paper/screen)
        light: false     // Optional light response test
    },
    liveness: {
        enabled: true
    },
    onSnapshot: (snapshot) => {
        // Track progress during challenges
        const state = snapshot.context.event.state;
        console.log(state.instruction); // "Turn your head left", etc.
    }
});
```

### Result Analysis

The `analyzeLivenessResult()` function checks:

1. **Face Detection**: `result.face` exists
2. **Face Stability**: `result.face.stability.isStable`
3. **Face Alignment**: `result.face.faceFit.isAligned`
4. **Liveness Challenges**: All challenges completed
   - Head pan left/right
   - Head pitch up/down
   - Mouth open
5. **Anti-Spoofing**: Real score > Paper score AND Screen score
   - `result.spoof.averageRealScore > 0.5`
   - `result.spoof.realScore > paperScore && realScore > screenScore`

**Pass Criteria:**
- Face detected and stable
- All liveness challenges completed
- Real score highest among (real, paper, screen)
- Real score > 50%

### Gender Detection (Stage 3)

Only runs if Stage 2 (liveness) passes:

```javascript
const detection = await faceapi
    .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
    .withFaceLandmarks()
    .withAgeAndGender();

// Returns: { gender, genderProbability, age }
```

Collects 10 frames and uses the highest confidence result.

### Data Saved to Supabase

```javascript
{
    gender: 'male' | 'female',
    gender_model: 'face-api.js ageGenderNet',
    gender_probability: 0.973,
    gender_detection_frames: 10,
    gender_estimated_at: '2026-12-14T...',
    
    // Additional metadata (not in DB yet, can add if needed)
    liveness_verified: true,
    liveness_real_score: 0.89,
    liveness_challenges_completed: ['head_pan_left', 'head_pan_right', 'mouth_open']
}
```

## Testing Guide

### Test Server
```bash
cd "/Users/nityam/Downloads/Bliend Chat"
python3 -m http.server 8000
```

**URL**: http://localhost:8000/profile.html

### Test Scenarios

#### ✅ Test 1: Live Face (Should PASS)
1. Click "AI Gender Verification"
2. Allow camera access
3. Wait for "Verifying liveness..." message
4. **Follow on-screen instructions**:
   - Turn head left when prompted
   - Turn head right when prompted
   - Open mouth when prompted
   - etc.
5. Wait for "Analyzing gender..."
6. **Expected**: 
   - Liveness: PASS (Real score 70-95%)
   - Gender: Detected with confidence
   - Status: "✅ Verification Complete"

#### ❌ Test 2: Printed Photo (Should FAIL)
1. Print a clear photo of a face
2. Hold it in front of camera
3. Click verification button
4. **Expected**:
   - Liveness: FAIL
   - Reason: "Spoofing detected - This appears to be a photo"
   - Paper score > Real score
   - Gender detection: NOT RUN (blocked by liveness failure)

#### ❌ Test 3: Phone/Tablet Screen (Should FAIL)
1. Display a photo or video on another device
2. Point camera at that screen
3. Click verification button
4. **Expected**:
   - Liveness: FAIL
   - Reason: "Spoofing detected - This appears to be a screen"
   - Screen score > Real score
   - Gender detection: NOT RUN

#### ⚠️ Test 4: Poor Lighting
1. Try in very dark or very bright lighting
2. **Expected**:
   - May fail face detection
   - Or may fail alignment checks
   - Clear error message shown

#### ⚠️ Test 5: Challenge Incomplete
1. Start verification
2. Don't follow the liveness instructions (don't move head)
3. **Expected**:
   - Liveness: FAIL
   - Reason: "Please complete all liveness challenges"
   - Shows completed/total count

### Monitoring Progress

**Browser Console** shows detailed logging:

```
[Stage 1] Initializing camera...
[Stage 1] ✓ Camera initialized
[Stage 1] Loading open-face-liveness models...
[Stage 1] ✓ Liveness models loaded
[Stage 1] Enabled checks: ['face', 'liveness', 'spoof']
[Stage 1] Loading face-api.js models...
[Stage 1] ✓ Face-api.js models loaded

[Stage 2] Starting liveness detection...
[Stage 2] Liveness progress: { phase: 'active', instruction: 'Turn your head left', ... }
[Stage 2] Liveness progress: { phase: 'active', instruction: 'Turn your head right', ... }
[Stage 2] Liveness verification complete: { face: {...}, liveness: {...}, spoof: {...} }
[Stage 2] ✓ Liveness check PASSED

[Stage 3] Starting gender estimation...
[Stage 3] Frame 1: male (97.3%)
[Stage 3] Frame 2: male (98.1%)
[Stage 3] ✓ Gender estimation complete: { gender: 'male', probability: 0.981, ... }

✅ Full verification result: { success: true, ... }
```

## Common Issues & Troubleshooting

### Issue: "Cannot find module 'open-face-liveness'"

**Solution**: Make sure the import map is correctly configured and the HTTP server can serve `/node_modules/` files.

### Issue: Models fail to load (404 errors)

**Solution**: Verify `/public/open-face-liveness/` directory exists with all 14 asset files.

```bash
ls -la public/open-face-liveness/
```

Should show:
- Multiple `.tflite` or `.bin` model files
- WASM files (`tfjs-backend-wasm.wasm`, etc.)
- Manifest or config JSON files

### Issue: Liveness always fails

**Possible causes**:
1. Not following the on-screen instructions
2. Face not centered in frame
3. Poor lighting conditions
4. Camera quality too low
5. Face too far from camera

**Debug**:
- Check console for specific failure reason
- Look at `result.face.faceFit.isAligned`
- Look at `result.liveness.completedChallenges` count

### Issue: Gender detection after liveness pass fails

**Possible causes**:
1. Face moved out of frame after liveness
2. Lighting changed
3. Face-api.js models not loaded

**Solution**: Check console for face-api errors, verify models loaded successfully.

### Issue: High spoof scores (paper/screen detected) on live face

**Rare, but possible in**:
- Very bright/washed out lighting
- Heavy makeup or filters applied
- Reflective surfaces behind user
- Low camera quality

**Debug**:
- Check actual `realScore`, `paperScore`, `screenScore` values
- Try different lighting
- Try different background

## Performance Notes

### Model Loading Time
- **First load**: 3-5 seconds (downloads models)
- **Subsequent loads**: 1-2 seconds (cached)

### Verification Time
- **Liveness Detection**: 10-20 seconds (depends on user response time to challenges)
- **Gender Detection**: 1-2 seconds (10 frames @ 100ms each)
- **Total**: ~15-25 seconds for complete workflow

### File Sizes
- open-face-liveness assets: ~15-20 MB
- face-api.js models (from CDN): ~5-7 MB
- **Total bandwidth** (first load): ~20-27 MB

## Security Considerations

✅ **Anti-Spoofing Protection**:
- Detects printed photos (paper)
- Detects phone/tablet screens
- Detects video playback (most cases)
- Uses active liveness challenges (requires interaction)

⚠️ **Known Limitations**:
- Very high-quality 3D masks might fool the system (rare, expensive)
- Pre-recorded video of someone doing liveness challenges (can be detected with light test)
- Identical twins (not distinguished)

**Recommendation**: For highest security, enable the `light` check:
```javascript
checks: {
    face: true,
    liveness: true,
    spoof: true,
    light: true  // Changes screen colors, user face should respond
}
```

## Database Schema

Existing columns (already created):
```sql
ALTER TABLE profiles 
ADD COLUMN gender_model TEXT,
ADD COLUMN gender_probability NUMERIC,
ADD COLUMN gender_detection_frames INTEGER,
ADD COLUMN gender_estimated_at TIMESTAMPTZ;
```

**Optional**: Add liveness metadata columns:
```sql
ALTER TABLE profiles
ADD COLUMN liveness_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN liveness_real_score NUMERIC,
ADD COLUMN liveness_verification_at TIMESTAMPTZ;
```

## Next Steps

1. **Test thoroughly** with all scenarios above
2. **Monitor console** for errors or unexpected behavior
3. **Adjust thresholds** if needed:
   - Minimum real score (currently 0.5)
   - Minimum gender confidence (currently 0.5)
4. **Consider adding** light check for extra security
5. **Consider saving** liveness metadata to database
6. **Add UI improvements**:
   - Progress bar during liveness challenges
   - Live video feed overlay showing face alignment guide
   - Better error messages with recovery suggestions

## Resources

- [open-face-liveness GitHub](https://github.com/abhigyaan-jha/open-face-liveness)
- [face-api.js Documentation](https://github.com/vladmandic/face-api)
- [TensorFlow.js WASM Backend](https://www.tensorflow.org/js/guide/platform_and_environment)

## Support

If issues persist:
1. Check browser console for detailed error logs
2. Verify all files are served correctly (Network tab)
3. Test in Chrome/Edge (best WASM support)
4. Try without browser extensions (some block camera/WASM)
5. Check camera permissions in browser settings
