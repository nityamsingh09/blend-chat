/**
 * Face-API.js Gender Detection - FIXED VERSION
 * Ensures actual model loading and real inference
 */

class FaceAPIGenderDetection {
    constructor() {
        this.modelsLoaded = false;
        this.modelPath = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';
        this.minConfidence = 0.5;
        this.requiredFrames = 3; // Reduced for faster testing
    }

    /**
     * Load face-api.js models with detailed logging
     */
    async loadModels() {
        try {
            console.log('📦 Starting model load from:', this.modelPath);
            console.log('⏳ Loading TinyFaceDetector...');
            
            // Check if faceapi is available
            if (typeof faceapi === 'undefined') {
                throw new Error('face-api.js not loaded. Check script tag.');
            }
            
            // Load models one by one with logging
            await faceapi.nets.tinyFaceDetector.loadFromUri(this.modelPath);
            console.log('✅ TinyFaceDetector loaded');
            
            await faceapi.nets.faceLandmark68Net.loadFromUri(this.modelPath);
            console.log('✅ FaceLandmark68Net loaded');
            
            await faceapi.nets.ageGenderNet.loadFromUri(this.modelPath);
            console.log('✅ AgeGenderNet loaded');

            // Verify models are actually loaded
            if (!faceapi.nets.tinyFaceDetector.isLoaded) {
                throw new Error('TinyFaceDetector failed to load');
            }
            if (!faceapi.nets.faceLandmark68Net.isLoaded) {
                throw new Error('FaceLandmark68Net failed to load');
            }
            if (!faceapi.nets.ageGenderNet.isLoaded) {
                throw new Error('AgeGenderNet failed to load');
            }

            this.modelsLoaded = true;
            console.log('✅ All face-api.js models verified and loaded successfully');
            
            return { success: true };
        } catch (error) {
            console.error('❌ Model loading failed:', error);
            console.error('Error details:', {
                message: error.message,
                stack: error.stack,
                modelPath: this.modelPath
            });
            return { 
                success: false, 
                message: error.message 
            };
        }
    }

    /**
     * Run actual face detection and gender inference
     */
    async detectFaceWithGender(videoElement) {
        if (!this.modelsLoaded) {
            console.error('❌ Models not loaded yet');
            return { success: false, message: 'Models not loaded' };
        }

        try {
            console.log('🔍 Running face detection...');
            
            // Run actual inference
            const detection = await faceapi
                .detectSingleFace(videoElement, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks()
                .withAgeAndGender();

            if (!detection) {
                console.warn('⚠️ No face detected in frame');
                return { success: false, message: 'No face detected' };
            }

            // Extract ACTUAL model outputs
            const gender = detection.gender; // 'male' or 'female' from model
            const genderProbability = detection.genderProbability; // 0-1 from model
            const age = Math.round(detection.age); // Age estimate from model

            console.log('✅ ACTUAL MODEL OUTPUT:', {
                gender: gender,
                probability: genderProbability,
                confidence: (genderProbability * 100).toFixed(1) + '%',
                age: age
            });

            return {
                success: true,
                gender: gender,
                probability: genderProbability,
                age: age,
                detection: detection
            };
        } catch (error) {
            console.error('❌ Detection error:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * Simple liveness check - look straight
     */
    async checkLookingStraight(videoElement) {
        const result = await this.detectFaceWithGender(videoElement);
        if (!result.success) {
            return result;
        }

        const landmarks = result.detection.landmarks;
        const nose = landmarks.getNose()[3];
        const box = result.detection.detection.box;
        const centerX = box.x + box.width / 2;
        const offset = Math.abs(nose.x - centerX);
        const isCentered = offset < box.width * 0.2;

        console.log('📍 Looking straight check:', isCentered ? 'PASS' : 'FAIL');
        return { 
            success: isCentered, 
            message: isCentered ? 'Looking straight ✓' : 'Please center your face'
        };
    }

    /**
     * Check head turn left
     */
    async checkHeadTurnLeft(videoElement) {
        const result = await this.detectFaceWithGender(videoElement);
        if (!result.success) {
            return result;
        }

        const landmarks = result.detection.landmarks;
        const nose = landmarks.getNose()[3];
        const box = result.detection.detection.box;
        const centerX = box.x + box.width / 2;
        const offset = nose.x - centerX;
        const isTurnedLeft = offset > box.width * 0.15;

        console.log('📍 Turn left check:', isTurnedLeft ? 'PASS' : 'FAIL');
        return { 
            success: isTurnedLeft, 
            message: isTurnedLeft ? 'Left turn detected ✓' : 'Turn your head left'
        };
    }

    /**
     * Check head turn right
     */
    async checkHeadTurnRight(videoElement) {
        const result = await this.detectFaceWithGender(videoElement);
        if (!result.success) {
            return result;
        }

        const landmarks = result.detection.landmarks;
        const nose = landmarks.getNose()[3];
        const box = result.detection.detection.box;
        const centerX = box.x + box.width / 2;
        const offset = nose.x - centerX;
        const isTurnedRight = offset < -box.width * 0.15;

        console.log('📍 Turn right check:', isTurnedRight ? 'PASS' : 'FAIL');
        return { 
            success: isTurnedRight, 
            message: isTurnedRight ? 'Right turn detected ✓' : 'Turn your head right'
        };
    }

    /**
     * Check blink
     */
    async checkBlink(videoElement) {
        const result = await this.detectFaceWithGender(videoElement);
        if (!result.success) {
            return result;
        }

        const landmarks = result.detection.landmarks;
        const leftEye = landmarks.getLeftEye();
        const rightEye = landmarks.getRightEye();
        
        const leftHeight = Math.abs(leftEye[1].y - leftEye[5].y);
        const leftWidth = Math.abs(leftEye[0].x - leftEye[3].x);
        const rightHeight = Math.abs(rightEye[1].y - rightEye[5].y);
        const rightWidth = Math.abs(rightEye[0].x - rightEye[3].x);
        
        const avgRatio = ((leftHeight / leftWidth) + (rightHeight / rightWidth)) / 2;
        const isBlinking = avgRatio < 0.18;

        console.log('📍 Blink check:', isBlinking ? 'PASS' : 'FAIL', 'ratio:', avgRatio.toFixed(3));
        return { 
            success: isBlinking, 
            message: isBlinking ? 'Blink detected ✓' : 'Please blink'
        };
    }

    /**
     * Perform liveness checks
     */
    async performLivenessChecks(videoElement, onProgress) {
        console.log('🔄 Starting liveness checks...');
        
        try {
            // Check 1: Look straight
            if (onProgress) onProgress('Look straight at camera');
            await this.sleep(1500);
            
            let attempts = 0;
            let success = false;
            while (!success && attempts < 15) {
                const result = await this.checkLookingStraight(videoElement);
                success = result.success;
                if (!success) await this.sleep(200);
                attempts++;
            }
            if (!success) throw new Error('Could not detect centered face');
            
            // Check 2: Turn left
            if (onProgress) onProgress('Turn your head LEFT');
            await this.sleep(1500);
            
            attempts = 0;
            success = false;
            while (!success && attempts < 15) {
                const result = await this.checkHeadTurnLeft(videoElement);
                success = result.success;
                if (!success) await this.sleep(200);
                attempts++;
            }
            if (!success) throw new Error('Could not detect left head turn');
            
            // Check 3: Turn right
            if (onProgress) onProgress('Turn your head RIGHT');
            await this.sleep(1500);
            
            attempts = 0;
            success = false;
            while (!success && attempts < 15) {
                const result = await this.checkHeadTurnRight(videoElement);
                success = result.success;
                if (!success) await this.sleep(200);
                attempts++;
            }
            if (!success) throw new Error('Could not detect right head turn');
            
            // Check 4: Blink
            if (onProgress) onProgress('Return to center and BLINK');
            await this.sleep(2000);
            
            attempts = 0;
            success = false;
            while (!success && attempts < 20) {
                const result = await this.checkBlink(videoElement);
                success = result.success;
                if (!success) await this.sleep(150);
                attempts++;
            }
            if (!success) throw new Error('Could not detect blink');
            
            console.log('✅ All liveness checks passed');
            return { success: true };
            
        } catch (error) {
            console.error('❌ Liveness check failed:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * Capture multiple frames and run ACTUAL inference
     */
    async captureAndAnalyzeFrames(videoElement, onProgress) {
        console.log('📸 Capturing frames for REAL model inference...');
        
        const predictions = [];
        
        for (let i = 0; i < this.requiredFrames; i++) {
            if (onProgress) {
                onProgress(`Running model inference on frame ${i + 1}/${this.requiredFrames}...`);
            }
            
            // Run ACTUAL model inference
            const result = await this.detectFaceWithGender(videoElement);
            
            if (result.success) {
                predictions.push({
                    gender: result.gender,
                    probability: result.probability,
                    age: result.age
                });
                
                console.log(`📊 Frame ${i + 1} ACTUAL result:`, {
                    gender: result.gender,
                    probability: result.probability.toFixed(4),
                    confidence: (result.probability * 100).toFixed(1) + '%'
                });
            } else {
                console.warn(`⚠️ Frame ${i + 1} failed:`, result.message);
            }
            
            if (i < this.requiredFrames - 1) {
                await this.sleep(400);
            }
        }
        
        if (predictions.length === 0) {
            throw new Error('No successful predictions from any frame');
        }
        
        console.log(`✅ Captured ${predictions.length} successful predictions`);
        return predictions;
    }

    /**
     * Aggregate predictions
     */
    aggregatePredictions(predictions) {
        console.log('🧮 Aggregating', predictions.length, 'predictions...');
        
        const malePreds = predictions.filter(p => p.gender === 'male');
        const femalePreds = predictions.filter(p => p.gender === 'female');
        
        const finalGender = malePreds.length >= femalePreds.length ? 'male' : 'female';
        const relevantPreds = finalGender === 'male' ? malePreds : femalePreds;
        const avgProbability = relevantPreds.reduce((sum, p) => sum + p.probability, 0) / relevantPreds.length;
        const avgAge = Math.round(predictions.reduce((sum, p) => sum + p.age, 0) / predictions.length);
        
        const result = {
            gender: finalGender,
            probability: avgProbability,
            age: avgAge,
            framesAnalyzed: predictions.length,
            breakdown: {
                male: malePreds.length,
                female: femalePreds.length
            }
        };
        
        console.log('📊 FINAL AGGREGATED RESULT:', result);
        return result;
    }

    /**
     * Full workflow
     */
    async performGenderDetection(videoElement, callbacks = {}) {
        const { onProgress, onLivenessComplete } = callbacks;
        
        try {
            // Ensure models loaded
            if (!this.modelsLoaded) {
                if (onProgress) onProgress('Loading models...');
                const loadResult = await this.loadModels();
                if (!loadResult.success) return loadResult;
            }
            
            // Initial face check
            if (onProgress) onProgress('Detecting face...');
            await this.sleep(1000);
            
            const initialCheck = await this.detectFaceWithGender(videoElement);
            if (!initialCheck.success) {
                return { 
                    success: false, 
                    message: 'No face detected. Ensure good lighting and face the camera.' 
                };
            }
            console.log('✅ Initial face detected');
            
            // Liveness checks
            if (onProgress) onProgress('Starting liveness checks...');
            await this.sleep(500);
            
            const livenessResult = await this.performLivenessChecks(videoElement, onProgress);
            if (!livenessResult.success) {
                return livenessResult;
            }
            
            if (onLivenessComplete) onLivenessComplete();
            console.log('✅ Liveness checks complete');
            
            // Capture and analyze frames
            if (onProgress) onProgress('Running AI model inference...');
            await this.sleep(1000);
            
            const predictions = await this.captureAndAnalyzeFrames(videoElement, onProgress);
            
            // Aggregate
            if (onProgress) onProgress('Aggregating results...');
            const finalResult = this.aggregatePredictions(predictions);
            
            console.log('✅ GENDER DETECTION COMPLETE:', finalResult);
            
            return {
                success: true,
                ...finalResult
            };
            
        } catch (error) {
            console.error('❌ Detection workflow failed:', error);
            return {
                success: false,
                message: error.message || 'Detection failed'
            };
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Export
window.FaceAPIGenderDetection = FaceAPIGenderDetection;

console.log('✅ FaceAPIGenderDetection class loaded');
