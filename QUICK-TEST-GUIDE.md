# Quick Test Guide - Liveness Detection Fix

## Test URL
http://localhost:8001/profile.html

## Quick Start
1. Open URL in browser
2. **Hard refresh**: Ctrl+Shift+R (Windows/Linux) or Cmd+Shift+R (Mac)
3. Open DevTools Console (F12 → Console tab)
4. Fill in Name and DOB (must be 18+)
5. Click "Verify with AI Gender Detection"
6. Grant camera permission

## What You Should See

### ✅ Success Indicators

#### In Browser
- Large, bold text showing: "Look at the camera"
- Then: "Turn your head left (1/2)" in primary color (purple/blue)
- Then: "Turn your head right (2/2)"
- Then: "Analyzing gender..."
- Finally: Gender result with confidence percentage

#### In Console
```
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: livenessChallenge
[Stage 2] Liveness: {
  phase: "active",
  instruction: "Turn your head left",
  currentChallenge: "head_pan_left",
  currentStep: 1,
  totalSteps: 2
}
[Stage 2] 🎯 Updating UI with instruction: Turn your head left (1/2)
```

### ❌ Failure Indicators

#### Stuck at Face Detection
Console shows:
```
[Stage 2] Stage: acquiringFace
```
**Solution**: 
- Improve lighting
- Face camera directly
- Remove obstructions

#### No Liveness State
Console shows:
```
[Stage 2] Liveness: null
```
**Problem**: Not entering liveness phase
**Check**: Previous stages for errors

#### Undefined Snapshot
Console shows:
```
Snapshot event: undefined
```
**Problem**: Old code still cached
**Solution**: Hard refresh (Ctrl+Shift+R)

## User Actions

### Challenge 1: Turn Head Left
- Keep face visible in frame
- Slowly turn head to the left
- Should take 2-3 seconds
- Wait for confirmation

### Challenge 2: Turn Head Right
- Return to center position first
- Slowly turn head to the right
- Should take 2-3 seconds
- Wait for completion

## Timing Expectations

- Face detection: 2-5 seconds
- Each challenge: 3-10 seconds
- Total liveness: 10-30 seconds
- Gender estimation: 5-10 seconds
- **Maximum timeout**: 60 seconds

## Common Issues

### "Infinite spinner"
- Check console for last stage
- Look for error messages
- Verify snapshot logs are appearing

### "Timeout after 60 seconds"
- Challenges not completing
- Try slower, more deliberate movements
- Ensure face stays in frame

### "Instructions not visible"
- Hard refresh browser
- Check verificationInstruction element exists
- Verify console shows instruction updates

## Debug Checklist

If not working, provide these from console:

1. ✓ All `[Stage 2] === Snapshot Update ===` blocks
2. ✓ Last `Stage:` value
3. ✓ Last `Liveness:` object (if any)
4. ✓ Any error messages
5. ✓ Video dimensions and readyState

## Expected Full Console Log

```
[Stage 1] Loading models in correct order: liveness first, then face-api...
[Stage 1] ✓ Liveness models loaded
[Stage 1] ✓ Face-api.js models loaded
[Stage 2] Starting liveness detection...
[Stage 2] Video readyState: 4
[Stage 2] Video dimensions: 1280 x 720
[Stage 2] Starting client.start() with video element...
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: acquiringFace
[Stage 2] Instruction: Look at the camera
[Stage 2] Face detected - score: 0.98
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
... (more updates as challenge progresses) ...
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: livenessChallenge
[Stage 2] Liveness: {
  phase: "celebrating",
  currentStep: 1,
  completedChallenges: ["head_pan_left"],
  ...
}
[Stage 2] === End Snapshot ===
[Stage 2] === Snapshot Update ===
[Stage 2] Stage: livenessChallenge
[Stage 2] Instruction: Turn your head right
[Stage 2] Liveness: {
  phase: "active",
  instruction: "Turn your head right",
  currentChallenge: "head_pan_right",
  currentStep: 2,
  ...
}
[Stage 2] 🎯 Updating UI with instruction: Turn your head right (2/2)
[Stage 2] === End Snapshot ===
... (more updates) ...
[Stage 2] Liveness verification complete
[Stage 2] ✓ Liveness check PASSED
[Stage 3] Starting gender estimation...
[Stage 3] ✓ Gender estimation complete: { gender: "Male", probability: 0.92, ... }
```

## Success Criteria

✅ **UI shows instructions** - Clear, visible text  
✅ **Instructions update** - Changes in real-time  
✅ **Console shows liveness state** - Detailed logs  
✅ **Challenges complete** - Workflow finishes  
✅ **No timeout** - Completes within 60 seconds  
✅ **Gender result** - Final result displayed  

If ALL criteria met → **Fix successful!** ✨

If ANY criteria failed → Report console logs for diagnosis
