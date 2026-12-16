/**
 * Face-API.js Gender Detection - SIMPLIFIED (No Liveness Checks)
 * Direct face detection and gender inference only
 */

class FaceAPIGenderDetection {
    constructor() {
        this.modelsLoaded = false;
        this.modelPath = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';
        this.minConfidence = 0.5;
        this.requiredFrames = 3;
    }

    /**
     * Load face-api.js models
     */
    async loadModels() {
        try {
            console.log('📦 Loading face-api.js models from CDN...');
            
            if (typeof faceapi === 'undefined') {
                throw new Error('face-api.js library not loaded');
            }
            
            await faceapi.nets.tinyFaceDetector.loadFromUri(this.modelPath);
            console.log('✅ TinyFaceDetector loaded');
            
            await faceapi.nets.faceLandmark68Net.loadFromUri(this.modelPath);
            console.log('✅ FaceLandmark68Net loaded');
            
            await faceapi.nets.ageGenderNet.loadFromUri(this.modelPath);
            console.log('✅ AgeGenderNet loaded');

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
            console.log('✅ All models loaded and verified');
            
            return { success: true };
        } catch (error) {
            console.error('❌ Model loading failed:', error);
            return { 
                success: false, 
                message: error.message 
            };
        }
    }

    /**
     * Detect face and run gender inference
     */
    async detectFaceWithGender(videoElement) {
        if (!this.modelsLoaded) {
            console.error('❌ Models not loaded');
            return { success: false, message: 'Models not loaded' };
        }

        try {
            console.log('🔍 Running face detection and gender inference...');
            
            const detection = await faceapi
                .detectSingleFace(videoElement, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks()
                .withAgeAndGender();

            if (!detection) {
                console.warn('⚠️ No face detected');
                return { success: false, message: 'No face detected' };
            }

            const gender = detection.gender;
            const genderProbability = detection.genderProbability;
            const age = Math.round(detection.age);

            console.log('✅ ACTUAL MODEL OUTPUT:', {
                gender: gender,
                probability: genderProbability.toFixed(4),
                confidence: (genderProbability * 100).toFixed(1) + '%',
                age: age
            });

            return {
                success: true,
                gender: gender,
                probability: genderProbability,
                age: age
            };
        } catch (error) {
            console.error('❌ Detection error:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * Capture multiple frames and aggregate results
     */
    async captureAndAnalyze(videoElement, onProgress) {
        console.log('📸 Capturing', this.requiredFrames, 'frames for analysis...');
        
        const predictions = [];
        
        for (let i = 0; i < this.requiredFrames; i++) {
            if (onProgress) {
                onProgress(`Analyzing frame ${i + 1}/${this.requiredFrames}...`);
            }
            
            const result = await this.detectFaceWithGender(videoElement);
            
            if (result.success) {
                predictions.push({
                    gender: result.gender,
                    probability: result.probability,
                    age: result.age
                });
                
                console.log(`📊 Frame ${i + 1}:`, {
                    gender: result.gender,
                    probability: result.probability.toFixed(4),
                    confidence: (result.probability * 100).toFixed(1) + '%'
                });
            } else {
                console.warn(`⚠️ Frame ${i + 1} failed:`, result.message);
            }
            
            if (i < this.requiredFrames - 1) {
                await this.sleep(500);
            }
        }
        
        if (predictions.length === 0) {
            throw new Error('Could not detect face in any frame');
        }
        
        console.log(`✅ Successfully analyzed ${predictions.length} frames`);
        return predictions;
    }

    /**
     * Aggregate predictions from multiple frames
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
        
        console.log('📊 FINAL RESULT:', result);
        return result;
    }

    /**
     * Main detection workflow (simplified - no liveness checks)
     */
    async performGenderDetection(videoElement, callbacks = {}) {
        const { onProgress, onComplete } = callbacks;
        
        try {
            // Load models if not already loaded
            if (!this.modelsLoaded) {
                if (onProgress) onProgress('Loading AI models...');
                const loadResult = await this.loadModels();
                if (!loadResult.success) {
                    return loadResult;
                }
            }
            
            // Initial face check
            if (onProgress) onProgress('Detecting face...');
            await this.sleep(1000);
            
            const initialCheck = await this.detectFaceWithGender(videoElement);
            if (!initialCheck.success) {
                return { 
                    success: false, 
                    message: 'No face detected. Please ensure your face is visible and well-lit.' 
                };
            }
            
            console.log('✅ Face detected, starting analysis');
            
            // Capture and analyze multiple frames
            if (onProgress) onProgress('Running AI analysis...');
            const predictions = await this.captureAndAnalyze(videoElement, onProgress);
            
            // Aggregate results
            if (onProgress) onProgress('Finalizing results...');
            const finalResult = this.aggregatePredictions(predictions);
            
            if (onComplete) onComplete(finalResult);
            
            console.log('✅ DETECTION COMPLETE');
            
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

window.FaceAPIGenderDetection = FaceAPIGenderDetection;
console.log('✅ FaceAPIGenderDetection (simplified) loaded');
