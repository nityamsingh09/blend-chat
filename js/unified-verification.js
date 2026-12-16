/**
 * Unified AI Gender Verification with Liveness Detection
 * 
 * Stage 1: Camera + Model Loading
 * Stage 2: Liveness/Anti-Spoofing Detection (open-face-liveness)
 * Stage 3: Gender Estimation (face-api.js) - only if liveness passes
 * Stage 4: Save to Supabase
 * 
 * NOTE: TensorFlow.js WASM paths are configured in profile.html
 * BEFORE this script loads, so both face-api.js and open-face-liveness
 * will use local WASM files from /open-face-liveness/vendor/tfjs-wasm/
 */

class UnifiedVerification {
    constructor() {
        this.livenessClient = null;
        this.faceApiLoaded = false;
        this.cameraStream = null;
        this.videoElement = null;
    }

    /**
     * Stage 1: Initialize camera and load both libraries
     */
    async initializeCamera(videoElement) {
        console.log('[Stage 1] Initializing camera...');
        
        this.videoElement = videoElement;
        
        try {
            // Request camera access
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
                        .then(resolve)
                        .catch(reject);
                };
                videoElement.onerror = reject;
            });
            
            console.log('[Stage 1] ✓ Camera initialized');
            return true;
        } catch (error) {
            console.error('[Stage 1] ✗ Camera initialization failed:', error);
            throw new Error(`Camera access failed: ${error.message}`);
        }
    }

    /**
     * Stage 1: Load open-face-liveness library
     */
    async loadLivenessModels() {
        console.log('[Stage 1] Loading open-face-liveness models...');
        
        try {
            // Dynamically import the open-face-liveness module
            const { createOpenFaceLivenessClient } = await import('open-face-liveness');
            
            // Create client with assetBaseUrl pointing to copied assets
            // This includes the WASM files at /open-face-liveness/vendor/tfjs-wasm/
            this.livenessClient = createOpenFaceLivenessClient({
                models: {
                    assetBaseUrl: '/open-face-liveness/',
                    tfjsWasmBaseUrl: '/open-face-liveness/vendor/tfjs-wasm/'
                }
            });
            
            // Preload models with all checks enabled
            // This will initialize TensorFlow.js WASM backend from local files
            await this.livenessClient.load({
                checks: {
                    face: true,
                    liveness: true,
                    spoof: true,
                    light: false  // Optional, can enable for better accuracy
                }
            });
            
            console.log('[Stage 1] ✓ Liveness models loaded');
            console.log('[Stage 1] Enabled checks:', this.livenessClient.getEnabledChecks());
            console.log('[Stage 1] TensorFlow.js backend (after liveness):', faceapi.tf.getBackend());
            return true;
        } catch (error) {
            console.error('[Stage 1] ✗ Liveness model loading failed:', error);
            throw new Error(`Liveness model loading failed: ${error.message}`);
        }
    }

    /**
     * Stage 1: Load face-api.js models
     * Note: TensorFlow.js WASM backend was already initialized by open-face-liveness
     * Both libraries share the same TensorFlow.js backend
     */
    async loadFaceApiModels() {
        console.log('[Stage 1] Loading face-api.js models...');
        
        if (this.faceApiLoaded) {
            console.log('[Stage 1] Face-api.js models already loaded');
            return true;
        }
        
        try {
            // Check which TensorFlow.js backend is active
            // open-face-liveness should have already initialized WASM
            const currentBackend = faceapi.tf.getBackend();
            console.log('[Stage 1] Current TensorFlow.js backend:', currentBackend);
            
            if (currentBackend !== 'wasm') {
                console.warn('[Stage 1] Expected WASM backend, but got:', currentBackend);
                console.warn('[Stage 1] open-face-liveness should have initialized WASM first');
            }
            
            // Ensure backend is ready
            await faceapi.tf.ready();
            console.log('[Stage 1] TensorFlow.js backend ready:', faceapi.tf.getBackend());
            
            // Now load face-api.js models
            // These will use the same WASM backend that liveness initialized
            const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';
            
            console.log('[Stage 1] Loading face-api.js model files...');
            await Promise.all([
                faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
                faceapi.nets.ageGenderNet.loadFromUri(MODEL_URL)
            ]);
            
            this.faceApiLoaded = true;
            console.log('[Stage 1] ✓ Face-api.js models loaded');
            console.log('[Stage 1] Using shared TensorFlow.js backend:', faceapi.tf.getBackend());
            return true;
        } catch (error) {
            console.error('[Stage 1] ✗ Face-api.js model loading failed:', error);
            throw new Error(`Face-api.js model loading failed: ${error.message}`);
        }
    }

    /**
     * Stage 2: Perform liveness and anti-spoofing detection
     * Returns: { passed, result, error }
     */
    async performLivenessDetection(callbacks = {}) {
        console.log('[Stage 2] Starting liveness detection...');
        
        if (!this.livenessClient) {
            throw new Error('Liveness client not initialized');
        }
        
        if (!this.videoElement) {
            throw new Error('Video element not initialized');
        }
        
        // Verify video is ready
        console.log('[Stage 2] Video readyState:', this.videoElement.readyState);
        console.log('[Stage 2] Video dimensions:', this.videoElement.videoWidth, 'x', this.videoElement.videoHeight);
        console.log('[Stage 2] Video playing:', !this.videoElement.paused);
        
        if (this.videoElement.readyState < 2) {
            throw new Error('Video not ready (readyState < 2)');
        }
        
        if (this.videoElement.videoWidth === 0 || this.videoElement.videoHeight === 0) {
            throw new Error('Video has no dimensions');
        }
        
        try {
            // Update UI: Liveness detection in progress
            if (callbacks.onProgress) {
                callbacks.onProgress('Verifying liveness... Please complete the challenges shown on screen.');
            }
            
            // Configure liveness challenges
            const livenessConfig = {
                // Specify which challenges to use
                // Using head movements only (no mouth_open for simplicity)
                challenges: ['head_pan_left', 'head_pan_right']
            };
            
            console.log('[Stage 2] Liveness configuration:', livenessConfig);
            console.log('[Stage 2] Starting client.start() with video element...');
            
            // Run liveness verification with snapshot callback
            const result = await this.livenessClient.start({
                video: this.videoElement,
                checks: {
                    face: true,
                    liveness: true,
                    spoof: true,
                    light: false
                },
                liveness: livenessConfig,
                onSnapshot: (snapshot) => {
                    // The snapshot IS the context - it has properties like stage, instruction, liveness, etc.
                    console.log('[Stage 2] === Snapshot Update ===');
                    console.log('[Stage 2] Stage:', snapshot.stage);
                    console.log('[Stage 2] Instruction:', snapshot.instruction);
                    
                    // Log liveness state details
                    if (snapshot.liveness) {
                        const state = snapshot.liveness;
                        console.log('[Stage 2] Liveness:', {
                            phase: state.phase,
                            instruction: state.instruction,
                            progress: state.progress,
                            currentChallenge: state.currentChallenge,
                            currentStep: state.currentStep,
                            totalSteps: state.totalSteps,
                            completedChallenges: state.completedChallenges,
                            direction: state.direction,
                            sequence: state.sequence
                        });
                        
                        // Update UI with current instruction from liveness state
                        if (callbacks.onLivenessInstruction && state.instruction) {
                            const progressText = state.totalSteps > 0 
                                ? ` (${state.currentStep}/${state.totalSteps})` 
                                : '';
                            const fullInstruction = `${state.instruction}${progressText}`;
                            console.log('[Stage 2] 🎯 Updating UI with instruction:', fullInstruction);
                            callbacks.onLivenessInstruction(fullInstruction);
                        }
                    }
                    
                    // Log face detection state
                    if (snapshot.detection) {
                        console.log('[Stage 2] Face detected - score:', snapshot.detection.score);
                    }
                    
                    // Log stability
                    if (snapshot.stability) {
                        console.log('[Stage 2] Face stability:', {
                            isStable: snapshot.stability.isStable,
                            progress: snapshot.stability.progress,
                            stableMs: snapshot.stability.stableMs
                        });
                    }
                    
                    // Handle errors
                    if (snapshot.error) {
                        console.error('[Stage 2] ❌ Snapshot error:', snapshot.error, snapshot.errorDetail);
                    }
                    
                    console.log('[Stage 2] === End Snapshot ===');
                }
            });
            
            console.log('[Stage 2] Liveness verification complete:', result);
            console.log('[Stage 2] Result checks:', result.checks);
            console.log('[Stage 2] Face result:', result.face ? 'present' : 'null');
            console.log('[Stage 2] Liveness result:', result.liveness ? 'present' : 'null');
            console.log('[Stage 2] Spoof result:', result.spoof ? 'present' : 'null');
            
            // Analyze results
            const analysis = this.analyzeLivenessResult(result);
            
            if (analysis.passed) {
                console.log('[Stage 2] ✓ Liveness check PASSED');
                if (callbacks.onSuccess) {
                    callbacks.onSuccess(analysis.message);
                }
            } else {
                console.log('[Stage 2] ✗ Liveness check FAILED:', analysis.reason);
                if (callbacks.onFailure) {
                    callbacks.onFailure(analysis.message);
                }
            }
            
            return {
                passed: analysis.passed,
                result: result,
                analysis: analysis
            };
            
        } catch (error) {
            console.error('[Stage 2] ✗ Liveness detection error:', error);
            console.error('[Stage 2] Error name:', error.name);
            console.error('[Stage 2] Error message:', error.message);
            console.error('[Stage 2] Error stack:', error.stack);
            
            if (callbacks.onError) {
                callbacks.onError(`Liveness detection failed: ${error.message}`);
            }
            
            return {
                passed: false,
                result: null,
                error: error.message
            };
        }
    }

    /**
     * Analyze liveness verification result
     */
    analyzeLivenessResult(result) {
        const analysis = {
            passed: false,
            reason: '',
            message: '',
            details: {}
        };
        
        // Check face verification
        if (result.face) {
            analysis.details.faceDetected = true;
            analysis.details.faceStable = result.face.stability?.isStable || false;
            analysis.details.faceAligned = result.face.faceFit?.isAligned || false;
        } else {
            analysis.reason = 'No face detected';
            analysis.message = 'Could not detect a face. Please ensure your face is clearly visible.';
            return analysis;
        }
        
        // Check liveness challenges
        if (result.liveness) {
            const completedCount = result.liveness.completedChallenges?.length || 0;
            const totalChallenges = result.liveness.sequence?.length || 0;
            
            analysis.details.livenessCompleted = completedCount === totalChallenges;
            analysis.details.completedChallenges = completedCount;
            analysis.details.totalChallenges = totalChallenges;
            
            if (!analysis.details.livenessCompleted) {
                analysis.reason = 'Liveness challenges incomplete';
                analysis.message = `Please complete all liveness challenges (${completedCount}/${totalChallenges} completed).`;
                return analysis;
            }
        } else {
            analysis.reason = 'Liveness check not performed';
            analysis.message = 'Liveness verification did not complete.';
            return analysis;
        }
        
        // Check anti-spoofing
        if (result.spoof) {
            const spoofData = result.spoof;
            
            // Check if the face is likely "real" (not paper/screen)
            const realScore = spoofData.averageRealScore || spoofData.medianRealScore || 0;
            const paperScore = spoofData.averagePaperScore || spoofData.medianPaperScore || 0;
            const screenScore = spoofData.averageScreenScore || spoofData.medianScreenScore || 0;
            
            analysis.details.realScore = realScore;
            analysis.details.paperScore = paperScore;
            analysis.details.screenScore = screenScore;
            analysis.details.spoofSampleCount = spoofData.sampleCount || 0;
            
            // Real score should be highest
            const isReal = realScore > paperScore && realScore > screenScore && realScore > 0.5;
            
            if (!isReal) {
                analysis.reason = 'Spoofing detected';
                analysis.message = `This appears to be a photo or screen, not a live person. Real: ${(realScore * 100).toFixed(1)}%, Paper: ${(paperScore * 100).toFixed(1)}%, Screen: ${(screenScore * 100).toFixed(1)}%`;
                return analysis;
            }
            
            analysis.details.antiSpoofPassed = true;
        } else {
            // Spoof check might be optional based on config
            console.warn('[Stage 2] Spoof check result not available');
        }
        
        // All checks passed
        analysis.passed = true;
        analysis.message = `Liveness verified successfully! Real score: ${((analysis.details.realScore || 0) * 100).toFixed(1)}%`;
        
        return analysis;
    }

    /**
     * Stage 3: Perform gender estimation using face-api.js
     * Only called if liveness passes
     */
    async performGenderEstimation(callbacks = {}) {
        console.log('[Stage 3] Starting gender estimation...');
        
        if (!this.faceApiLoaded) {
            throw new Error('Face-api.js models not loaded');
        }
        
        if (!this.videoElement) {
            throw new Error('Video element not initialized');
        }
        
        try {
            const startTime = Date.now();
            let bestResult = null;
            let frameCount = 0;
            const maxFrames = 10;
            const minConfidence = 0.5; // 50% minimum confidence
            
            if (callbacks.onProgress) {
                callbacks.onProgress('Analyzing gender from facial features...');
            }
            
            // Collect multiple frames for better accuracy
            for (let i = 0; i < maxFrames; i++) {
                frameCount++;
                
                // Run face-api.js detection with age and gender
                const detection = await faceapi
                    .detectSingleFace(this.videoElement, new faceapi.TinyFaceDetectorOptions())
                    .withFaceLandmarks()
                    .withAgeAndGender();
                
                if (detection && detection.gender && detection.genderProbability) {
                    console.log(`[Stage 3] Frame ${frameCount}: ${detection.gender} (${(detection.genderProbability * 100).toFixed(1)}%)`);
                    
                    // Keep the result with highest confidence
                    if (!bestResult || detection.genderProbability > bestResult.genderProbability) {
                        bestResult = detection;
                    }
                    
                    // If we have high confidence, we can stop early
                    if (detection.genderProbability >= 0.9) {
                        console.log('[Stage 3] High confidence result found, stopping early');
                        break;
                    }
                }
                
                // Wait a bit between frames
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            const totalTime = Date.now() - startTime;
            
            if (!bestResult) {
                console.error('[Stage 3] ✗ No valid gender detection');
                if (callbacks.onError) {
                    callbacks.onError('Could not detect gender from facial features.');
                }
                return {
                    success: false,
                    error: 'No gender detection available'
                };
            }
            
            const confidence = bestResult.genderProbability;
            
            if (confidence < minConfidence) {
                console.error('[Stage 3] ✗ Confidence too low:', (confidence * 100).toFixed(1) + '%');
                if (callbacks.onError) {
                    callbacks.onError(`Gender confidence too low: ${(confidence * 100).toFixed(1)}%. Please try again in better lighting.`);
                }
                return {
                    success: false,
                    error: 'Confidence below threshold'
                };
            }
            
            const result = {
                gender: bestResult.gender,
                probability: confidence,
                age: bestResult.age,
                frames: frameCount,
                totalTime: totalTime,
                model: 'face-api.js ageGenderNet'
            };
            
            console.log('[Stage 3] ✓ Gender estimation complete:', result);
            
            if (callbacks.onSuccess) {
                callbacks.onSuccess(result);
            }
            
            return {
                success: true,
                result: result
            };
            
        } catch (error) {
            console.error('[Stage 3] ✗ Gender estimation error:', error);
            
            if (callbacks.onError) {
                callbacks.onError(`Gender estimation failed: ${error.message}`);
            }
            
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Stop camera and cleanup
     */
    cleanup() {
        console.log('Cleaning up resources...');
        
        if (this.cameraStream) {
            this.cameraStream.getTracks().forEach(track => track.stop());
            this.cameraStream = null;
        }
        
        if (this.videoElement) {
            this.videoElement.srcObject = null;
        }
        
        if (this.livenessClient) {
            this.livenessClient.reset();
        }
    }

    /**
     * Full workflow: Camera → Liveness → Gender → Result
     */
    async performFullVerification(videoElement, callbacks = {}) {
        try {
            // Stage 1: Initialize
            if (callbacks.onStageChange) {
                callbacks.onStageChange(1, 'Initializing camera and models...');
            }
            
            // Initialize camera
            try {
                await this.initializeCamera(videoElement);
            } catch (cameraError) {
                return {
                    success: false,
                    stage: 1,
                    component: 'camera',
                    error: `Camera initialization failed: ${cameraError.message}`
                };
            }
            
            // IMPORTANT: Load liveness models FIRST
            // This initializes TensorFlow.js WASM backend from local files
            // face-api.js will then use the same backend
            console.log('[Stage 1] Loading models in correct order: liveness first, then face-api...');
            
            // Load liveness models (initializes WASM backend)
            try {
                await this.loadLivenessModels();
            } catch (livenessError) {
                return {
                    success: false,
                    stage: 1,
                    component: 'liveness-models',
                    error: `Liveness model loading failed: ${livenessError.message}`
                };
            }
            
            // Load face-api models (uses existing WASM backend)
            try {
                await this.loadFaceApiModels();
            } catch (faceApiError) {
                return {
                    success: false,
                    stage: 1,
                    component: 'face-api-models',
                    error: `Face-api.js model loading failed: ${faceApiError.message}`
                };
            }
            
            // Stage 2: Liveness Detection (with timeout)
            if (callbacks.onStageChange) {
                callbacks.onStageChange(2, 'Verifying liveness...');
            }
            
            console.log('[Stage 2] Starting liveness detection with 60 second timeout...');
            
            // Create timeout promise
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => {
                    reject(new Error('Liveness detection timeout after 60 seconds'));
                }, 60000); // 60 second timeout
            });
            
            // Race between liveness detection and timeout
            let livenessResult;
            try {
                livenessResult = await Promise.race([
                    this.performLivenessDetection({
                        onProgress: callbacks.onProgress,
                        onLivenessInstruction: callbacks.onLivenessInstruction
                    }),
                    timeoutPromise
                ]);
            } catch (timeoutError) {
                console.error('[Stage 2] Liveness detection timed out');
                return {
                    success: false,
                    stage: 2,
                    component: 'liveness-detection',
                    error: 'Liveness detection timed out. Please try again.'
                };
            }
            
            if (!livenessResult.passed) {
                return {
                    success: false,
                    stage: 2,
                    component: 'liveness-detection',
                    error: livenessResult.analysis?.message || livenessResult.error || 'Liveness verification failed',
                    livenessResult: livenessResult
                };
            }
            
            // Stage 3: Gender Estimation (only if liveness passed)
            if (callbacks.onStageChange) {
                callbacks.onStageChange(3, 'Analyzing gender...');
            }
            
            const genderResult = await this.performGenderEstimation({
                onProgress: callbacks.onProgress
            });
            
            if (!genderResult.success) {
                return {
                    success: false,
                    stage: 3,
                    component: 'gender-estimation',
                    error: genderResult.error,
                    livenessResult: livenessResult,
                    genderResult: genderResult
                };
            }
            
            // Success!
            return {
                success: true,
                stage: 4,
                livenessResult: livenessResult,
                genderResult: genderResult
            };
            
        } catch (error) {
            console.error('Full verification error:', error);
            return {
                success: false,
                stage: 0,
                component: 'unknown',
                error: error.message
            };
        }
    }
}

// Export for use in profile.html
window.UnifiedVerification = UnifiedVerification;
