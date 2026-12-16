// Liveness Verification System for Bliend Chat
// Verifies user is a real person without detecting gender

let livenessDetector = null;
let isLivenessModelLoaded = false;

// Initialize face detection model
async function initializeLivenessDetection() {
    console.log('🤖 Initializing liveness verification...');
    
    try {
        // Check if TensorFlow.js and BlazeFace are available
        if (typeof tf === 'undefined') {
            throw new Error('TensorFlow.js not loaded');
        }
        
        if (typeof blazeface === 'undefined') {
            throw new Error('BlazeFace model not loaded');
        }
        
        console.log('✅ TensorFlow.js version:', tf.version.tfjs);
        
        // Load BlazeFace model for face detection
        console.log('📦 Loading BlazeFace model...');
        livenessDetector = await blazeface.load();
        console.log('✅ Face detection model loaded');
        
        isLivenessModelLoaded = true;
        return { success: true, message: 'Liveness detection initialized' };
        
    } catch (error) {
        console.error('❌ Failed to initialize liveness detection:', error);
        isLivenessModelLoaded = false;
        return { 
            success: false, 
            message: 'Failed to load verification models: ' + error.message 
        };
    }
}

// Detect if face is present in video
async function detectFace(videoElement) {
    if (!livenessDetector) {
        throw new Error('Liveness detector not initialized');
    }
    
    try {
        const predictions = await livenessDetector.estimateFaces(videoElement, false);
        
        if (!predictions || predictions.length === 0) {
            return {
                detected: false,
                message: 'No face detected'
            };
        }
        
        return {
            detected: true,
            face: predictions[0],
            message: 'Face detected'
        };
        
    } catch (error) {
        console.error('Face detection error:', error);
        return {
            detected: false,
            message: 'Face detection failed'
        };
    }
}

// Gesture detector for liveness check
class LivenessGestureDetector {
    constructor(videoElement) {
        this.videoElement = videoElement;
        this.previousLandmarks = null;
        this.gestures = {
            lookStraight: false,
            lookLeft: false,
            lookRight: false,
            blink: false
        };
        this.faceCenterHistory = [];
        this.blinkHistory = [];
    }
    
    async detectGestures() {
        if (!livenessDetector) return this.gestures;
        
        try {
            const predictions = await livenessDetector.estimateFaces(this.videoElement, false);
            
            if (!predictions || predictions.length === 0) {
                return this.gestures;
            }
            
            const face = predictions[0];
            const landmarks = face.landmarks;
            
            // Calculate face center
            const faceCenter = [
                (face.topLeft[0] + face.bottomRight[0]) / 2,
                (face.topLeft[1] + face.bottomRight[1]) / 2
            ];
            
            // Store face center history
            this.faceCenterHistory.push(faceCenter);
            if (this.faceCenterHistory.length > 10) {
                this.faceCenterHistory.shift();
            }
            
            // Detect "look straight" (initial position)
            if (!this.gestures.lookStraight && this.faceCenterHistory.length >= 3) {
                this.gestures.lookStraight = true;
            }
            
            // Detect head turns (left/right)
            if (this.faceCenterHistory.length >= 5) {
                const startX = this.faceCenterHistory[0][0];
                const currentX = faceCenter[0];
                const movement = currentX - startX;
                
                // Left turn (face moves right in image)
                if (movement > 30 && !this.gestures.lookLeft) {
                    this.gestures.lookLeft = true;
                    console.log('✅ Detected: Look Left');
                }
                
                // Right turn (face moves left in image)
                if (movement < -30 && !this.gestures.lookRight) {
                    this.gestures.lookRight = true;
                    console.log('✅ Detected: Look Right');
                }
            }
            
            // Detect blink (simplified)
            if (landmarks && this.previousLandmarks) {
                const leftEye = landmarks[0];
                const rightEye = landmarks[1];
                const prevLeftEye = this.previousLandmarks[0];
                const prevRightEye = this.previousLandmarks[1];
                
                // Check for vertical eye movement (blink indicator)
                const leftEyeMove = Math.abs(leftEye[1] - prevLeftEye[1]);
                const rightEyeMove = Math.abs(rightEye[1] - prevRightEye[1]);
                
                if (leftEyeMove > 3 || rightEyeMove > 3) {
                    this.blinkHistory.push(1);
                } else {
                    this.blinkHistory.push(0);
                }
                
                // Keep last 20 frames
                if (this.blinkHistory.length > 20) {
                    this.blinkHistory.shift();
                }
                
                // Detect blink pattern
                const blinkCount = this.blinkHistory.filter(v => v === 1).length;
                if (blinkCount >= 3 && !this.gestures.blink) {
                    this.gestures.blink = true;
                    console.log('✅ Detected: Blink');
                }
            }
            
            this.previousLandmarks = landmarks;
            
        } catch (error) {
            console.error('Gesture detection error:', error);
        }
        
        return this.gestures;
    }
    
    reset() {
        this.gestures = {
            lookStraight: false,
            lookLeft: false,
            lookRight: false,
            blink: false
        };
        this.previousLandmarks = null;
        this.faceCenterHistory = [];
        this.blinkHistory = [];
    }
    
    allGesturesComplete() {
        return this.gestures.lookStraight && 
               this.gestures.lookLeft && 
               this.gestures.lookRight && 
               this.gestures.blink;
    }
    
    getCompletedCount() {
        return Object.values(this.gestures).filter(v => v === true).length;
    }
}

// Perform full liveness verification
async function performLivenessVerification(videoElement, callbacks = {}) {
    if (!isLivenessModelLoaded) {
        const initResult = await initializeLivenessDetection();
        if (!initResult.success) {
            return initResult;
        }
    }
    
    try {
        // Step 1: Initial face detection
        if (callbacks.onStep) callbacks.onStep('Detecting face...');
        await sleep(500);
        
        const faceCheck = await detectFace(videoElement);
        if (!faceCheck.detected) {
            return {
                success: false,
                message: 'No face detected. Please look at the camera.'
            };
        }
        
        console.log('✅ Initial face detected');
        
        // Step 2: Gesture verification for liveness
        if (callbacks.onStep) callbacks.onStep('Please look straight at the camera');
        await sleep(1500);
        
        const gestureDetector = new LivenessGestureDetector(videoElement);
        
        // Instructions for user
        const instructions = [
            { message: 'Look straight at the camera', duration: 1500 },
            { message: 'Now turn your head to the LEFT', duration: 2500 },
            { message: 'Now turn your head to the RIGHT', duration: 2500 },
            { message: 'Please BLINK your eyes', duration: 2000 }
        ];
        
        for (const instruction of instructions) {
            if (callbacks.onStep) callbacks.onStep(instruction.message);
            
            const checkInterval = 300;
            const iterations = Math.floor(instruction.duration / checkInterval);
            
            for (let i = 0; i < iterations; i++) {
                await sleep(checkInterval);
                await gestureDetector.detectGestures();
                
                if (callbacks.onProgress) {
                    callbacks.onProgress(gestureDetector.gestures);
                }
            }
        }
        
        // Step 3: Verify all gestures completed
        if (callbacks.onStep) callbacks.onStep('Verifying liveness...');
        await sleep(1000);
        
        const completedCount = gestureDetector.getCompletedCount();
        const allComplete = gestureDetector.allGesturesComplete();
        
        console.log('Gesture completion:', gestureDetector.gestures);
        console.log('Completed count:', completedCount, '/ 4');
        
        // Require at least 3 out of 4 gestures
        if (completedCount >= 3) {
            return {
                success: true,
                verified: true,
                gesturesCompleted: completedCount,
                totalGestures: 4,
                message: 'Liveness verified successfully!',
                timestamp: new Date().toISOString()
            };
        } else {
            return {
                success: false,
                verified: false,
                gesturesCompleted: completedCount,
                totalGestures: 4,
                message: `Only ${completedCount} out of 4 gestures detected. Please try again with clearer movements.`
            };
        }
        
    } catch (error) {
        console.error('❌ Liveness verification error:', error);
        return {
            success: false,
            message: 'Verification failed: ' + error.message
        };
    }
}

// Helper function
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Export functions
window.LivenessVerification = {
    initializeLivenessDetection,
    detectFace,
    performLivenessVerification,
    LivenessGestureDetector,
    isModelLoaded: () => isLivenessModelLoaded
};
