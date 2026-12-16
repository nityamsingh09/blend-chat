/**
 * Unified AI Gender Verification with Browser-Compatible Liveness Detection
 * 
 * Uses face-api.js for both liveness detection and gender estimation
 * No bundler required - works directly in browser
 * 
 * Flow:
 * 1. Load face-api.js models
 * 2. Initialize camera
 * 3. Run liveness challenges (blink, turn left, turn right)
 * 4. Run gender estimation (age/gender model)
 * 5. Return results
 */

class UnifiedVerification {
    constructor() {
        this.modelsLoaded = false;
        this.cameraStream = null;
        this.videoElement = null;
        this.livenessDetector = null;
        this.detectionLoopId = null;
    }
    
    /**
     * Load all required face-api.js models
     */
    async loadModels() {
        if (this.modelsLoaded) {
            console.log('[Models] Already loaded');
            return true;
        }
        
        console.log('[Models] Loading face-api.js models...');
        
        try {
            const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';
            
            // Load models required for both liveness and gender detection
            await Promise.all([
                faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
                faceapi.nets.ageGenderNet.loadFromUri(MODEL_URL)
            ]);
            
            this.modelsLoaded = true;
            console.log('[Models] ✓ All models loaded successfully');
            return true;
        } catch (error) {
            console.error('[Models] ✗ Failed to load models:', error);
            throw new Error(`Model loading failed: ${error.message}`);
        }
    }
    
    /**
     * Initialize camera
     */
    async initializeCamera(videoElement) {
        console.log('[Camera] Initializing...');
        
        this.videoElement = videoElement;
        
        try {
            this.cameraStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'user'
                },
                audio: false
            });
            
            videoElement.srcObject = this.cameraStream;
            
            // Wait for video to be ready
            await new Promise((resolve, reject) => {
                videoElement.onloadedmetadata = () => {
                    videoElement.play()
                        .then(() => {
                            console.log('[Camera] ✓ Ready:', 
                                videoElement.videoWidth, 'x', videoElement.videoHeight);
                            resolve();
                        })
                        .catch(reject);
                };
                videoElement.onerror = reject;
                
                // Timeout after 10 seconds
                setTimeout(() => reject(new Error('Video loading timeout')), 10000);
            });
            
            return true;
        } catch (error) {
            console.error('[Camera] ✗ Failed:', error);
            throw new Error(`Camera initialization failed: ${error.message}`);
        }
    }
    
    /**
     * Run liveness detection challenges
     */
    async performLivenessDetection(callbacks = {}) {
        console.log('[Liveness] Starting detection...');
        
        if (!this.modelsLoaded) {
            throw new Error('Models not loaded');
        }
        
        if (!this.videoElement) {
            throw new Error('Video element not initialized');
        }
        
        // Create liveness detector
        this.livenessDetector = new LivenessDetector();
        
        // Set up callbacks
        this.livenessDetector.callbacks = {
            onProgress: callbacks.onProgress,
            onChallenge: callbacks.onChallenge,
            onComplete: callbacks.onComplete,
            onError: callbacks.onError
        };
        
        // Run detection with all challenges
        const challenges = ['blink', 'turnLeft', 'turnRight'];
        
        try {
            const result = await this.livenessDetector.runDetection(
                this.videoElement,
                challenges
            );
            
            console.log('[Liveness] Detection complete:', result);
            
            return {
                success: result.success,
                message: result.message,
                details: result.results,
                spoofCheck: result.spoofCheck
            };
        } catch (error) {
            console.error('[Liveness] ✗ Detection failed:', error);
            return {
                success: false,
                message: `Liveness detection failed: ${error.message}`,
                error: error
            };
        }
    }
    
    /**
     * Perform gender estimation using face-api.js
     */
    async performGenderEstimation(callbacks = {}) {
        console.log('[Gender] Starting estimation...');
        
        if (!this.modelsLoaded) {
            throw new Error('Models not loaded');
        }
        
        if (!this.videoElement) {
            throw new Error('Video element not initialized');
        }
        
        try {
            const startTime = Date.now();
            const results = [];
            const maxFrames = 30; // Analyze 30 frames
            const minConfidence = 0.3;
            
            if (callbacks.onProgress) {
                callbacks.onProgress('Analyzing facial features...');
            }
            
            for (let i = 0; i < maxFrames; i++) {
                try {
                    const detection = await faceapi
                        .detectSingleFace(this.videoElement, new faceapi.TinyFaceDetectorOptions())
                        .withFaceLandmarks()
                        .withAgeAndGender();
                    
                    if (detection && detection.gender) {
                        results.push({
                            gender: detection.gender,
                            genderProbability: detection.genderProbability,
                            age: detection.age
                        });
                        
                        if (callbacks.onProgress && i % 10 === 0) {
                            callbacks.onProgress(`Analyzing... ${Math.round((i / maxFrames) * 100)}%`);
                        }
                    }
                    
                    // Small delay between frames
                    await new Promise(resolve => setTimeout(resolve, 50));
                } catch (frameError) {
                    console.warn('[Gender] Frame analysis error:', frameError);
                }
            }
            
            if (results.length === 0) {
                throw new Error('No face detected during gender estimation');
            }
            
            // Aggregate results
            const maleCount = results.filter(r => r.gender === 'male').length;
            const femaleCount = results.filter(r => r.gender === 'female').length;
            
            const detectedGender = maleCount > femaleCount ? 'male' : 'female';
            const genderResults = results.filter(r => r.gender === detectedGender);
            
            const avgProbability = genderResults.reduce((sum, r) => sum + r.genderProbability, 0) / genderResults.length;
            const avgAge = results.reduce((sum, r) => sum + r.age, 0) / results.length;
            
            const confidence = avgProbability * 100;
            const totalTime = Date.now() - startTime;
            
            console.log('[Gender] ✓ Estimation complete:', {
                gender: detectedGender,
                confidence: confidence.toFixed(1),
                age: Math.round(avgAge),
                framesAnalyzed: results.length
            });
            
            return {
                success: true,
                result: {
                    gender: detectedGender.charAt(0).toUpperCase() + detectedGender.slice(1),
                    probability: avgProbability,
                    confidence: confidence,
                    age: Math.round(avgAge),
                    framesAnalyzed: results.length,
                    totalTime: totalTime,
                    model: 'face-api.js ageGenderNet',
                    maleCount: maleCount,
                    femaleCount: femaleCount
                }
            };
            
        } catch (error) {
            console.error('[Gender] ✗ Estimation failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }
    
    /**
     * Complete verification workflow
     */
    async performFullVerification(videoElement, callbacks = {}) {
        const startTime = Date.now();
        
        try {
            // Stage 1: Load models
            if (callbacks.onStageChange) {
                callbacks.onStageChange(1, 'Loading AI models...');
            }
            
            await this.loadModels();
            
            // Stage 2: Initialize camera
            if (callbacks.onStageChange) {
                callbacks.onStageChange(2, 'Initializing camera...');
            }
            
            await this.initializeCamera(videoElement);
            
            // Small delay to ensure video is stable
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Stage 3: Liveness detection
            if (callbacks.onStageChange) {
                callbacks.onStageChange(3, 'Starting liveness verification...');
            }
            
            const livenessResult = await this.performLivenessDetection({
                onProgress: callbacks.onProgress,
                onChallenge: callbacks.onLivenessInstruction
            });
            
            if (!livenessResult.success) {
                return {
                    success: false,
                    stage: 3,
                    component: 'liveness-detection',
                    error: livenessResult.message,
                    livenessResult: livenessResult
                };
            }
            
            // Stage 4: Gender estimation
            if (callbacks.onStageChange) {
                callbacks.onStageChange(4, 'Analyzing gender appearance...');
            }
            
            const genderResult = await this.performGenderEstimation({
                onProgress: callbacks.onProgress
            });
            
            if (!genderResult.success) {
                return {
                    success: false,
                    stage: 4,
                    component: 'gender-estimation',
                    error: genderResult.error,
                    livenessResult: livenessResult,
                    genderResult: genderResult
                };
            }
            
            const totalTime = Date.now() - startTime;
            
            console.log('[Verification] ✓ Complete! Total time:', totalTime, 'ms');
            
            return {
                success: true,
                stage: 5,
                livenessResult: livenessResult,
                genderResult: genderResult,
                totalTime: totalTime
            };
            
        } catch (error) {
            console.error('[Verification] ✗ Fatal error:', error);
            return {
                success: false,
                stage: 0,
                component: 'unknown',
                error: error.message
            };
        }
    }
    
    /**
     * Cleanup resources
     */
    cleanup() {
        console.log('[Cleanup] Stopping detection and releasing camera...');
        
        // Stop liveness detection
        if (this.livenessDetector) {
            this.livenessDetector.stop();
            this.livenessDetector = null;
        }
        
        // Cancel any animation frames
        if (this.detectionLoopId) {
            cancelAnimationFrame(this.detectionLoopId);
            this.detectionLoopId = null;
        }
        
        // Stop camera stream
        if (this.cameraStream) {
            this.cameraStream.getTracks().forEach(track => {
                track.stop();
                console.log('[Cleanup] Stopped track:', track.kind);
            });
            this.cameraStream = null;
        }
        
        // Clear video element
        if (this.videoElement) {
            this.videoElement.srcObject = null;
            this.videoElement = null;
        }
        
        console.log('[Cleanup] ✓ Complete');
    }
}

// Export for use in profile.html
window.UnifiedVerification = UnifiedVerification;
