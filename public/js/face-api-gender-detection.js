/**
 * Face-API.js Gender Detection Module
 * Uses ageGenderNet model for facial gender presentation estimation
 * 
 * IMPORTANT: This estimates facial appearance presentation, NOT gender identity.
 * Results are experimental and should not be used for identity verification or access control.
 */

class FaceAPIGenderDetection {
    constructor() {
        this.modelsLoaded = false;
        this.modelPath = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';
        this.minConfidence = 0.5;
        this.requiredFrames = 5;
        this.gestureCheckComplete = false;
    }

    /**
     * Load face-api.js models
     */
    async loadModels() {
        try {
            console.log('📦 Loading face-api.js models from CDN...');
            
            // Load required models
            await Promise.all([
                faceapi.nets.tinyFaceDetector.loadFromUri(this.modelPath),
                faceapi.nets.faceLandmark68Net.loadFromUri(this.modelPath),
                faceapi.nets.ageGenderNet.loadFromUri(this.modelPath)
            ]);

            this.modelsLoaded = true;
            console.log('✅ Face-api.js models loaded successfully');
            console.log('   - TinyFaceDetector: Face detection');
            console.log('   - FaceLandmark68Net: Facial landmarks');
            console.log('   - AgeGenderNet: Gender estimation');
            
            return { success: true };
        } catch (error) {
            console.error('❌ Failed to load face-api.js models:', error);
            return { 
                success: false, 
                message: 'Failed to load AI models: ' + error.message 
            };
        }
    }

    /**
     * Detect face with landmarks and gender
     */
    async detectFaceWithGender(videoElement) {
        if (!this.modelsLoaded) {
            throw new Error('Models not loaded');
        }

        try {
            // Detect face with landmarks and age/gender
            const detection = await faceapi
                .detectSingleFace(videoElement, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks()
                .withAgeAndGender();

            if (!detection) {
                return { success: false, message: 'No face detected' };
            }

            // Extract gender prediction
            const gender = detection.gender; // 'male' or 'female'
            const genderProbability = detection.genderProbability; // 0-1
            const age = Math.round(detection.age);

            console.log('👤 Face detected:', {
                gender,
                probability: genderProbability.toFixed(4),
                age,
                confidence: (genderProbability * 100).toFixed(1) + '%'
            });

            return {
                success: true,
                gender,
                probability: genderProbability,
                age,
                detection
            };
        } catch (error) {
            console.error('❌ Face detection error:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * Check if user is looking straight (centered face)
     */
    async checkLookingStraight(videoElement) {
        const result = await this.detectFaceWithGender(videoElement);
        if (!result.success) {
            return { success: false, message: result.message };
        }

        const detection = result.detection;
        const landmarks = detection.landmarks;
        
        // Get nose position relative to face box
        const nose = landmarks.getNose()[3]; // Nose tip
        const box = detection.detection.box;
        const centerX = box.x + box.width / 2;
        
        // Check if nose is roughly centered
        const offset = Math.abs(nose.x - centerX);
        const isCentered = offset < box.width * 0.15; // Allow 15% deviation

        return { 
            success: isCentered, 
            message: isCentered ? 'Looking straight' : 'Please look straight at camera' 
        };
    }

    /**
     * Check head turn left
     */
    async checkHeadTurnLeft(videoElement) {
        const result = await this.detectFaceWithGender(videoElement);
        if (!result.success) {
            return { success: false, message: result.message };
        }

        const detection = result.detection;
        const landmarks = detection.landmarks;
        
        const nose = landmarks.getNose()[3];
        const box = detection.detection.box;
        const centerX = box.x + box.width / 2;
        
        // Nose should be to the right of center (face turned left)
        const offset = nose.x - centerX;
        const isTurnedLeft = offset > box.width * 0.1;

        return { 
            success: isTurnedLeft, 
            message: isTurnedLeft ? 'Head turned left detected' : 'Please turn your head left' 
        };
    }

    /**
     * Check head turn right
     */
    async checkHeadTurnRight(videoElement) {
        const result = await this.detectFaceWithGender(videoElement);
        if (!result.success) {
            return { success: false, message: result.message };
        }

        const detection = result.detection;
        const landmarks = detection.landmarks;
        
        const nose = landmarks.getNose()[3];
        const box = detection.detection.box;
        const centerX = box.x + box.width / 2;
        
        // Nose should be to the left of center (face turned right)
        const offset = nose.x - centerX;
        const isTurnedRight = offset < -box.width * 0.1;

        return { 
            success: isTurnedRight, 
            message: isTurnedRight ? 'Head turned right detected' : 'Please turn your head right' 
        };
    }

    /**
     * Check eye blink (simplified - checks eye aspect ratio)
     */
    async checkBlink(videoElement) {
        const result = await this.detectFaceWithGender(videoElement);
        if (!result.success) {
            return { success: false, message: result.message };
        }

        const detection = result.detection;
        const landmarks = detection.landmarks;
        
        // Get left and right eye landmarks
        const leftEye = landmarks.getLeftEye();
        const rightEye = landmarks.getRightEye();
        
        // Calculate eye aspect ratio (simplified)
        const leftEyeHeight = Math.abs(leftEye[1].y - leftEye[5].y);
        const leftEyeWidth = Math.abs(leftEye[0].x - leftEye[3].x);
        const leftRatio = leftEyeHeight / leftEyeWidth;
        
        const rightEyeHeight = Math.abs(rightEye[1].y - rightEye[5].y);
        const rightEyeWidth = Math.abs(rightEye[0].x - rightEye[3].x);
        const rightRatio = rightEyeHeight / rightEyeWidth;
        
        const avgRatio = (leftRatio + rightRatio) / 2;
        
        // Blink detected if ratio is very low
        const isBlinking = avgRatio < 0.15;
        
        return { 
            success: isBlinking, 
            message: isBlinking ? 'Blink detected' : 'Please blink' 
        };
    }

    /**
     * Perform liveness checks (gestures)
     */
    async performLivenessChecks(videoElement, onProgress) {
        console.log('🔍 Starting liveness checks...');
        
        try {
            // Check 1: Look straight
            if (onProgress) onProgress('Please look straight at the camera');
            await this.sleep(1000);
            
            let attempts = 0;
            let success = false;
            while (!success && attempts < 10) {
                const result = await this.checkLookingStraight(videoElement);
                success = result.success;
                if (!success) await this.sleep(300);
                attempts++;
            }
            
            if (!success) {
                throw new Error('Failed to detect centered face. Please ensure good lighting and face the camera.');
            }
            
            await this.sleep(500);
            
            // Check 2: Turn left
            if (onProgress) onProgress('Turn your head LEFT');
            await this.sleep(1500);
            
            attempts = 0;
            success = false;
            while (!success && attempts < 10) {
                const result = await this.checkHeadTurnLeft(videoElement);
                success = result.success;
                if (!success) await this.sleep(300);
                attempts++;
            }
            
            if (!success) {
                throw new Error('Failed to detect left head turn. Please turn your head clearly to the left.');
            }
            
            await this.sleep(500);
            
            // Check 3: Return to center and turn right
            if (onProgress) onProgress('Turn your head RIGHT');
            await this.sleep(1500);
            
            attempts = 0;
            success = false;
            while (!success && attempts < 10) {
                const result = await this.checkHeadTurnRight(videoElement);
                success = result.success;
                if (!success) await this.sleep(300);
                attempts++;
            }
            
            if (!success) {
                throw new Error('Failed to detect right head turn. Please turn your head clearly to the right.');
            }
            
            await this.sleep(500);
            
            // Check 4: Blink
            if (onProgress) onProgress('Return to center and BLINK your eyes');
            await this.sleep(2000);
            
            attempts = 0;
            success = false;
            while (!success && attempts < 15) {
                const result = await this.checkBlink(videoElement);
                success = result.success;
                if (!success) await this.sleep(200);
                attempts++;
            }
            
            if (!success) {
                throw new Error('Failed to detect blink. Please blink clearly.');
            }
            
            console.log('✅ Liveness checks passed');
            this.gestureCheckComplete = true;
            
            return { success: true };
            
        } catch (error) {
            console.error('❌ Liveness check failed:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * Capture multiple frames and aggregate gender predictions
     */
    async captureAndAnalyzeFrames(videoElement, onProgress) {
        console.log('📸 Capturing frames for gender analysis...');
        
        const predictions = [];
        const frameDelay = 500; // ms between frames
        
        for (let i = 0; i < this.requiredFrames; i++) {
            if (onProgress) {
                onProgress(`Analyzing frame ${i + 1} of ${this.requiredFrames}...`);
            }
            
            const result = await this.detectFaceWithGender(videoElement);
            
            if (result.success) {
                predictions.push({
                    gender: result.gender,
                    probability: result.probability,
                    age: result.age
                });
                
                console.log(`📊 Frame ${i + 1}: ${result.gender} (${(result.probability * 100).toFixed(1)}%)`);
            } else {
                console.warn(`⚠️ Frame ${i + 1} failed: ${result.message}`);
            }
            
            if (i < this.requiredFrames - 1) {
                await this.sleep(frameDelay);
            }
        }
        
        if (predictions.length === 0) {
            throw new Error('Failed to analyze any frames. Please ensure your face is clearly visible.');
        }
        
        return predictions;
    }

    /**
     * Aggregate predictions across frames
     */
    aggregatePredictions(predictions) {
        console.log('🧮 Aggregating predictions from', predictions.length, 'frames...');
        
        // Count male and female predictions
        const malePredictions = predictions.filter(p => p.gender === 'male');
        const femalePredictions = predictions.filter(p => p.gender === 'female');
        
        // Determine majority gender
        const finalGender = malePredictions.length >= femalePredictions.length ? 'male' : 'female';
        
        // Calculate average probability for the final gender
        const relevantPredictions = finalGender === 'male' ? malePredictions : femalePredictions;
        const avgProbability = relevantPredictions.reduce((sum, p) => sum + p.probability, 0) / relevantPredictions.length;
        
        // Calculate average age
        const avgAge = Math.round(predictions.reduce((sum, p) => sum + p.age, 0) / predictions.length);
        
        console.log('📊 Final aggregation:', {
            gender: finalGender,
            probability: avgProbability.toFixed(4),
            confidence: (avgProbability * 100).toFixed(1) + '%',
            framesAnalyzed: predictions.length,
            maleFrames: malePredictions.length,
            femaleFrames: femalePredictions.length,
            estimatedAge: avgAge
        });
        
        return {
            gender: finalGender,
            probability: avgProbability,
            age: avgAge,
            framesAnalyzed: predictions.length,
            breakdown: {
                male: malePredictions.length,
                female: femalePredictions.length
            }
        };
    }

    /**
     * Full workflow: liveness checks + gender detection
     */
    async performGenderDetection(videoElement, callbacks = {}) {
        const { onProgress, onLivenessComplete, onAnalysisComplete } = callbacks;
        
        try {
            // Step 1: Ensure models are loaded
            if (!this.modelsLoaded) {
                if (onProgress) onProgress('Loading AI models...');
                const loadResult = await this.loadModels();
                if (!loadResult.success) {
                    return loadResult;
                }
            }
            
            // Step 2: Initial face detection
            if (onProgress) onProgress('Detecting face...');
            await this.sleep(1000);
            
            const initialCheck = await this.detectFaceWithGender(videoElement);
            if (!initialCheck.success) {
                return { 
                    success: false, 
                    message: 'No face detected. Please ensure your face is clearly visible and well-lit.' 
                };
            }
            
            // Step 3: Liveness checks
            if (onProgress) onProgress('Starting liveness verification...');
            await this.sleep(500);
            
            const livenessResult = await this.performLivenessChecks(videoElement, onProgress);
            if (!livenessResult.success) {
                return livenessResult;
            }
            
            if (onLivenessComplete) onLivenessComplete();
            
            // Step 4: Capture and analyze frames
            if (onProgress) onProgress('Capturing frames for analysis...');
            await this.sleep(1000);
            
            const predictions = await this.captureAndAnalyzeFrames(videoElement, onProgress);
            
            // Step 5: Aggregate results
            if (onProgress) onProgress('Aggregating results...');
            const finalResult = this.aggregatePredictions(predictions);
            
            if (onAnalysisComplete) onAnalysisComplete(finalResult);
            
            return {
                success: true,
                ...finalResult
            };
            
        } catch (error) {
            console.error('❌ Gender detection failed:', error);
            return {
                success: false,
                message: error.message || 'Gender detection failed. Please try again.'
            };
        }
    }

    /**
     * Helper: Sleep for specified milliseconds
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Export for use in profile.html
window.FaceAPIGenderDetection = FaceAPIGenderDetection;
