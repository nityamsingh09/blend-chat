# Liveness Detection Fix - Testing Instructions

## What Was Fixed

### Root Cause
The snapshot callback was looking at the wrong object structure:
- **Before**: `snapshot.context?.event?.type` (WRONG - this doesn't exist)
- **After**: `snapshot.instruction`, `snapshot.liveness`, `snapshot.stage` (CORRECT)

The `onSnapshot` callback receives an `OpenFaceLivenessSnapshot` object directly with these properties:
- `stage: string` - Current verification stage ('livenessChallenge', 'faceReady', etc.)
- `instruction: string` - Current instruction text from the library
- `liveness: LivenessChallengeState` - Contains:
  - `phase: string` - Current phase ('idle', 'stabilizing', 'active', 'celebrating', 'recentering', 'complete')
  - `instruction: string` - Detailed instruction for current challenge
  - `currentChallenge: string` - e.g., 'head_pan_left', 'head_pan_right'
  - `currentStep: number` - Current step index (1-based)
  - `totalSteps: number` - Total number of challenges
  - `completedChallenges: array` - List of completed challenges
  - `direction: string` - 'left', 'right', 'up', 'down', 'none'
  - `progress: number` - Progress value 0.0 to 1.0

### Changes Made

1. **Fixed snapshot callback structure** (`js/unified-verification.js`):
   - Now reads `snapshot.liveness.instruction` correctly
   - Logs all relevant state information
   - Passes instruction with progress to UI callback

2. **Enhanced UI display** (`profile.html`):
   - Made instruction text larger, bolder, and more prominent
   - Added primary color highlighting for active instructions
   - Shows progress (e.g., "Turn your head left (1/2)")

3. **Added comprehensive logging**:
   - Stage transitions
   - Liveness state updates with all properties
   - Face detection and stability
   - Challenge progress and completion

## Testing Steps

### 1. Open the Application
- Navigate to: http://localhost:8001/profile.html
- **Hard refresh**: Ctrl+Shift+R (Windows/Linux) or Cmd+Shift+R (Mac)

### 2. Start Verification
- Fill in Name and Date of Birth (must be 18+)
- Click "Verify with AI Gender Detection"
- Grant camera permission when prompted

### 3. What You Should See

#### A. Console Logs (Open DevTools → Console)

You should see detailed logs like:
```
[Stage 1] Loading models in correct order: liveness first, then face-api...
[Stage 2] Starting liveness detection with 60 second timeout...
[Stage 2] Video readyState: 4
[Stage 2] Video dimensions: 1280 x 720
[Stage 2] Starting client.start() with video element...
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: acquiringFace
[Stage 2] Instruction: Look at the camera
[Stage 2] Face detected - score: 0.95
[Stage 2] === End Snapshot ===
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: livenessChallenge
[Stage 2] Instruction: Turn your head left
[Stage 2] Liveness: {
  phase: "active",
  instruction: "Turn your head left",
  progress: 0.3,
  currentChallenge: "head_pan_left",
  currentStep: 1,
  totalSteps: 2,
  completedChallenges: [],
  direction: "left",
  sequence: ["head_pan_left", "head_pan_right"]
}
[Stage 2] 🎯 Updating UI with instruction: Turn your head left (1/2)
```

#### B. UI Display

The instruction area should show:
1. **Initial Phase**: "Look at the camera"
2. **Challenge 1**: "Turn your head left (1/2)" (in large, bold, primary color text)
3. **Challenge 2**: "Turn your head right (2/2)" (after completing first challenge)
4. **Completion**: "Analyzing gender..."

#### C. Expected Behavior

1. Camera opens and shows video feed
2. Face detection starts
3. Clear, visible instruction appears: "Look at the camera" or "Turn your head left"
4. User performs the requested action
5. Progress updates in real-time
6. Next challenge appears after completion
7. Workflow continues to gender estimation
8. Results display with gender and confidence

### 4. What to Check

✅ **Challenge instructions are visible** - Text should be large, bold, and clear  
✅ **Instructions update in real-time** - Text changes as you perform actions  
✅ **Progress is shown** - e.g., "(1/2)" or "(2/2)"  
✅ **Console shows liveness state** - Detailed logs with phase, challenge, progress  
✅ **Challenges complete** - Workflow doesn't get stuck  
✅ **No timeout** - Should complete within 60 seconds  

### 5. Common Issues and Solutions

#### Issue: Instructions still don't appear
**Check console for**:
- `snapshot.liveness: null` → Library isn't entering liveness phase
- `snapshot.stage` stuck at 'acquiringFace' → Face detection not stable
- `snapshot.error` → Error preventing liveness start

**Solutions**:
- Ensure good lighting
- Face camera directly
- Remove obstructions (glasses, masks)
- Move closer to camera

#### Issue: Challenges don't complete
**Check console for**:
- `progress: 0.0` or not increasing → Motion not detected
- `phase: "stabilizing"` for too long → Face not stable enough
- `phase: "recentering"` → Moved too far from starting position

**Solutions**:
- Perform clear, deliberate head movements
- Keep face within camera frame
- Don't move too far from starting position
- Ensure face remains aligned during movements

#### Issue: Timeout after 60 seconds
**Check console for**:
- Last `snapshot.liveness.phase` value
- Last `snapshot.liveness.progress` value
- Any error messages

**This indicates**: Detector couldn't complete challenges. Try:
- Slower, more deliberate movements
- Better lighting
- Moving closer to camera
- Ensuring face stays in frame

## Expected Console Output Example

```
[Stage 1] Loading models in correct order: liveness first, then face-api...
[Stage 1] Loading open-face-liveness models...
[Stage 1] ✓ Liveness models loaded
[Stage 1] Loading face-api.js models...
[Stage 1] Current TensorFlow.js backend: wasm
[Stage 1] ✓ Face-api.js models loaded
[Stage 2] Starting liveness detection with 60 second timeout...
[Stage 2] Video readyState: 4
[Stage 2] Video dimensions: 1280 x 720
[Stage 2] Video playing: true
[Stage 2] Liveness configuration: { challenges: ["head_pan_left", "head_pan_right"] }
[Stage 2] Starting client.start() with video element...
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: acquiringFace
[Stage 2] Instruction: Look at the camera
[Stage 2] Face detected - score: 0.98
[Stage 2] Face stability: { isStable: false, progress: 0.4, stableMs: 400 }
[Stage 2] === End Snapshot ===
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: faceReady
[Stage 2] Face stability: { isStable: true, progress: 1.0, stableMs: 1000 }
[Stage 2] === End Snapshot ===
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: livenessChallenge
[Stage 2] Instruction: Turn your head left
[Stage 2] Liveness: {
  phase: "active",
  instruction: "Turn your head left",
  progress: 0.5,
  currentChallenge: "head_pan_left",
  currentStep: 1,
  totalSteps: 2,
  completedChallenges: [],
  direction: "left",
  sequence: ["head_pan_left", "head_pan_right"]
}
[Stage 2] 🎯 Updating UI with instruction: Turn your head left (1/2)
[Stage 2] === End Snapshot ===
... (more snapshot updates as challenge progresses) ...
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: livenessChallenge
[Stage 2] Liveness: {
  phase: "complete",
  currentStep: 2,
  completedChallenges: ["head_pan_left", "head_pan_right"],
  ...
}
[Stage 2] === End Snapshot ===
[Stage 2] Liveness verification complete
[Stage 2] ✓ Liveness check PASSED
[Stage 3] Starting gender estimation...
[Stage 3] ✓ Gender estimation complete
```

## Success Criteria

The fix is confirmed working when:

1. ✅ Console shows `[Stage 2] Liveness:` logs with actual challenge data
2. ✅ UI displays clear, readable challenge instructions
3. ✅ Instructions update in real-time as user performs actions
4. ✅ Progress counter shows (1/2), (2/2), etc.
5. ✅ Liveness phase completes and transitions to gender estimation
6. ✅ No infinite spinner
7. ✅ No timeout
8. ✅ Full workflow completes successfully

## If Still Not Working

If challenges still don't appear or complete, provide these console logs:

1. All `[Stage 2] === Snapshot Update ===` blocks
2. Any error messages
3. The last `snapshot.liveness` state before timeout/failure
4. The last `snapshot.stage` value

This will help diagnose whether:
- Library isn't generating challenges (configuration issue)
- Challenges are generated but not detected (motion detection issue)
- State isn't updating (integration issue)
