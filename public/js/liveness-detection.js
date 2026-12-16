/**
 * Browser-compatible Liveness Detection using face-api.js
 * 
 * Implements:
 * - Blink detection using eye aspect ratio
 * - Head turn left/right detection using face landmarks
 * - Anti-spoofing checks using multiple frames
 * 
 * No bundler required - works directly in browser with face-api.js from CDN
 */

class LivenessDetector {
    constructor() {
        this.isDetecting = false;
        this.detectionResults = {
            blinkDetected: false,
            leftTurnDetected: false,
            rightTurnDetected: false,
            framesAnalyzed: 0,
            spoofScore: 0
        };
        
        // Detection thresholds
        this.thresholds = {
            eyeAspectRatio: 0.25,        // Below this = eye closed
            blinkFrames: 2,               // Min frames with closed eyes
            headYawLeft: -15,             // Degrees (negative = left)
            headYawRight: 15,             // Degrees (positive = right)
            minFramesPerChallenge: 5,     // Min frames to confirm
            movementThreshold: 10         // Minimum movement in degrees
        };
        
        // State tracking
        this.state = {
            currentChallenge: null,
            eyeClosedFrames: 0,
            eyeOpenFrames: 0,
            leftTurnFrames: 0,
            rightTurnFrames: 0,
            neutralFrames: 0,
            previousYaw: 0,
            frameHistory: []
        };
        
        this.callbacks = {
            onProgress: null,
            onChallenge: null,
            onComplete: null,
            onError: null
        };
    }
    
    /**
     * Calculate Eye Aspect Ratio for blink detection
     * EAR = (||p2-p6|| + ||p3-p5||) / (2 * ||p1-p4||)
     */
    calculateEyeAspectRatio(eyeLandmarks) {
        if (!eyeLandmarks || eyeLandmarks.length < 6) return 1.0;
        
        const p1 = eyeLandmarks[0];
        const p2 = eyeLandmarks[1];
        const p3 = eyeLandmarks[2];
        const p4 = eyeLandmarks[3];
        const p5 = eyeLandmarks[4];
        const p6 = eyeLandmarks[5];
        
        const vertical1 = this.distance(p2, p6);
        const vertical2 = this.distance(p3, p5);
        const horizontal = this.distance(p1, p4);
        
        const ear = (vertical1 + vertical2) / (2.0 * horizontal);
        return ear;
    }
    
    distance(point1, point2) {
        const dx = point1.x - point2.x;
        const dy = point1.y - point2.y;
        return Math.sqrt(dx * dx + dy * dy);
    }
    
    /**
     * Calculate head pose (yaw, pitch, roll) from facial landmarks
     * Simplified estimation using key landmark positions
     */
    calculateHeadPose(landmarks) {
        // Get key facial landmarks
        const nose = landmarks.getNose();
        const leftEye = landmarks.getLeftEye();
        const rightEye = landmarks.getRightEye();
        const mouth = landmarks.getMouth();
        
        if (!nose || !leftEye || !rightEye || !mouth) {
            return { yaw: 0, pitch: 0, roll: 0 };
        }
        
        // Calculate center points
        const noseTip = nose[3]; // Nose tip
        const leftEyeCenter = this.getCenterPoint(leftEye);
        const rightEyeCenter = this.getCenterPoint(rightEye);
        const mouthCenter = this.getCenterPoint(mouth);
        
        // Calculate yaw (left-right rotation) based on eye-to-nose distances
        const leftEyeToNose = this.distance(leftEyeCenter, noseTip);
        const rightEyeToNose = this.distance(rightEyeCenter, noseTip);
        const eyeDistance = this.distance(leftEyeCenter, rightEyeCenter);
        
        // Yaw estimation: ratio difference converted to degrees
        const yawRatio = (rightEyeToNose - leftEyeToNose) / eyeDistance;
        const yaw = yawRatio * 60; // Scale to degrees (-30 to +30 roughly)
        
        // Calculate pitch (up-down rotation) based on nose-to-mouth vertical distance
        const noseMouthDist = Math.abs(noseTip.y - mouthCenter.y);
        const faceHeight = Math.abs(noseTip.y - ((leftEyeCenter.y + rightEyeCenter.y) / 2));
        const pitchRatio = (noseMouthDist / faceHeight) - 1.0;
        const pitch = pitchRatio * 30;
        
        // Calculate roll (tilt) based on eye horizontal alignment
        const eyeAngle = Math.atan2(
            rightEyeCenter.y - leftEyeCenter.y,
            rightEyeCenter.x - leftEyeCenter.x
        );
        const roll = eyeAngle * (180 / Math.PI);
        
        return { yaw, pitch, roll };
    }
    
    getCenterPoint(points) {
        const sum = points.reduce((acc, p) => ({
            x: acc.x + p.x,
            y: acc.y + p.y
        }), { x: 0, y: 0 });
        
        return {
            x: sum.x / points.length,
            y: sum.y / points.length
        };
    }
    
    /**
     * Detect blink in current frame
     */
    detectBlink(landmarks) {
        const leftEye = landmarks.getLeftEye();
        const rightEye = landmarks.getRightEye();
        
        const leftEAR = this.calculateEyeAspectRatio(leftEye);
        const rightEAR = this.calculateEyeAspectRatio(rightEye);
        const avgEAR = (leftEAR + rightEAR) / 2.0;
        
        const isEyeClosed = avgEAR < this.thresholds.eyeAspectRatio;
        
        if (isEyeClosed) {
            this.state.eyeClosedFrames++;
            this.state.eyeOpenFrames = 0;
        } else {
            this.state.eyeOpenFrames++;
            
            // Blink detected: eyes were closed for minimum frames, now open
            if (this.state.eyeClosedFrames >= this.thresholds.blinkFrames) {
                console.log('[Liveness] Blink detected! Closed frames:', this.state.eyeClosedFrames);
                this.state.eyeClosedFrames = 0;
                return true;
            }
            
            this.state.eyeClosedFrames = 0;
        }
        
        return false;
    }
    
    /**
     * Detect head turn left/right
     */
    detectHeadTurn(pose) {
        const { yaw } = pose;
        
        // Detect left turn (negative yaw)
        if (yaw < this.thresholds.headYawLeft) {
            this.state.leftTurnFrames++;
            this.state.rightTurnFrames = 0;
            this.state.neutralFrames = 0;
            
            if (this.state.leftTurnFrames >= this.thresholds.minFramesPerChallenge) {
                console.log('[Liveness] Left turn detected! Yaw:', yaw.toFixed(2));
                return 'left';
            }
        }
        // Detect right turn (positive yaw)
        else if (yaw > this.thresholds.headYawRight) {
            this.state.rightTurnFrames++;
            this.state.leftTurnFrames = 0;
            this.state.neutralFrames = 0;
            
            if (this.state.rightTurnFrames >= this.thresholds.minFramesPerChallenge) {
                console.log('[Liveness] Right turn detected! Yaw:', yaw.toFixed(2));
                return 'right';
            }
        }
        // Neutral position
        else {
            this.state.neutralFrames++;
            if (this.state.neutralFrames > 3) {
                this.state.leftTurnFrames = 0;
                this.state.rightTurnFrames = 0;
            }
        }
        
        this.state.previousYaw = yaw;
        return null;
    }
    
    /**
     * Process a single frame
     */
    async processFrame(video) {
        try {
            // Detect face with landmarks
            const detection = await faceapi
                .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks();
            
            if (!detection) {
                return {
                    faceDetected: false,
                    message: 'No face detected'
                };
            }
            
            const landmarks = detection.landmarks;
            const pose = this.calculateHeadPose(landmarks);
            
            this.detectionResults.framesAnalyzed++;
            
            // Store frame data for anti-spoofing
            this.state.frameHistory.push({
                timestamp: Date.now(),
                pose: pose,
                score: detection.detection.score
            });
            
            // Keep only recent frames
            if (this.state.frameHistory.length > 30) {
                this.state.frameHistory.shift();
            }
            
            return {
                faceDetected: true,
                landmarks: landmarks,
                pose: pose,
                score: detection.detection.score
            };
            
        } catch (error) {
            console.error('[Liveness] Frame processing error:', error);
            return {
                faceDetected: false,
                error: error.message
            };
        }
    }
    
    /**
     * Check for spoofing (static image detection)
     */
    checkForSpoofing() {
        if (this.state.frameHistory.length < 10) {
            return { isSpoofed: false, confidence: 0 };
        }
        
        // Calculate variance in pose over time
        const yaws = this.state.frameHistory.map(f => f.pose.yaw);
        const pitches = this.state.frameHistory.map(f => f.pose.pitch);
        
        const yawVariance = this.calculateVariance(yaws);
        const pitchVariance = this.calculateVariance(pitches);
        
        // Low variance = likely a static photo
        const totalVariance = yawVariance + pitchVariance;
        const isSpoofed = totalVariance < 2.0; // Threshold for static detection
        
        console.log('[Liveness] Anti-spoof check - Variance:', totalVariance.toFixed(2));
        
        return {
            isSpoofed: isSpoofed,
            confidence: isSpoofed ? 0.8 : 0.2,
            variance: totalVariance
        };
    }
    
    calculateVariance(values) {
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
        return squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
    }
    
    /**
     * Run complete liveness detection workflow
     */
    async runDetection(video, challenges = ['blink', 'turnLeft', 'turnRight']) {
        console.log('[Liveness] Starting detection with challenges:', challenges);
        
        this.isDetecting = true;
        this.detectionResults = {
            blinkDetected: false,
            leftTurnDetected: false,
            rightTurnDetected: false,
            framesAnalyzed: 0,
            spoofScore: 0
        };
        
        const challengeQueue = [...challenges];
        let currentChallengeIndex = 0;
        let frameCount = 0;
        const maxFrames = 300; // 10 seconds at 30fps
        
        return new Promise((resolve, reject) => {
            const detectionLoop = async () => {
                if (!this.isDetecting) {
                    resolve({
                        success: false,
                        message: 'Detection cancelled',
                        results: this.detectionResults
                    });
                    return;
                }
                
                if (frameCount++ > maxFrames) {
                    this.isDetecting = false;
                    resolve({
                        success: false,
                        message: 'Detection timeout',
                        results: this.detectionResults
                    });
                    return;
                }
                
                // Process current frame
                const frameResult = await this.processFrame(video);
                
                if (!frameResult.faceDetected) {
                    if (this.callbacks.onProgress) {
                        this.callbacks.onProgress('Please position your face in the frame');
                    }
                    requestAnimationFrame(detectionLoop);
                    return;
                }
                
                // Check current challenge
                const currentChallenge = challengeQueue[currentChallengeIndex];
                
                if (currentChallenge === 'blink' && !this.detectionResults.blinkDetected) {
                    if (this.callbacks.onChallenge) {
                        this.callbacks.onChallenge('Please blink your eyes', 1, challenges.length);
                    }
                    
                    const blinkDetected = this.detectBlink(frameResult.landmarks);
                    if (blinkDetected) {
                        this.detectionResults.blinkDetected = true;
                        currentChallengeIndex++;
                        this.state.eyeClosedFrames = 0;
                        this.state.eyeOpenFrames = 0;
                    }
                }
                else if (currentChallenge === 'turnLeft' && !this.detectionResults.leftTurnDetected) {
                    if (this.callbacks.onChallenge) {
                        this.callbacks.onChallenge('Turn your head left', currentChallengeIndex + 1, challenges.length);
                    }
                    
                    const turn = this.detectHeadTurn(frameResult.pose);
                    if (turn === 'left') {
                        this.detectionResults.leftTurnDetected = true;
                        currentChallengeIndex++;
                        this.state.leftTurnFrames = 0;
                    }
                }
                else if (currentChallenge === 'turnRight' && !this.detectionResults.rightTurnDetected) {
                    if (this.callbacks.onChallenge) {
                        this.callbacks.onChallenge('Turn your head right', currentChallengeIndex + 1, challenges.length);
                    }
                    
                    const turn = this.detectHeadTurn(frameResult.pose);
                    if (turn === 'right') {
                        this.detectionResults.rightTurnDetected = true;
                        currentChallengeIndex++;
                        this.state.rightTurnFrames = 0;
                    }
                }
                
                // Check if all challenges completed
                if (currentChallengeIndex >= challengeQueue.length) {
                    // Run anti-spoofing check
                    const spoofCheck = this.checkForSpoofing();
                    this.detectionResults.spoofScore = spoofCheck.confidence;
                    
                    this.isDetecting = false;
                    
                    if (spoofCheck.isSpoofed) {
                        resolve({
                            success: false,
                            message: 'Spoofing detected. Please use a live camera feed, not a photo or video.',
                            results: this.detectionResults,
                            spoofCheck: spoofCheck
                        });
                    } else {
                        if (this.callbacks.onComplete) {
                            this.callbacks.onComplete();
                        }
                        
                        resolve({
                            success: true,
                            message: 'Liveness verification successful',
                            results: this.detectionResults,
                            spoofCheck: spoofCheck
                        });
                    }
                    return;
                }
                
                requestAnimationFrame(detectionLoop);
            };
            
            detectionLoop();
        });
    }
    
    /**
     * Stop detection
     */
    stop() {
        this.isDetecting = false;
    }
}

// Export for use in other scripts
window.LivenessDetector = LivenessDetector;
