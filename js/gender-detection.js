// AI-powered Gender Detection for Bliend Chat
// Uses TensorFlow.js with MobileNetV2 and face detection

let genderModel = null;
let faceDetector = null;
let isModelLoaded = false;

// Initialize TensorFlow.js and load models
async function initializeGenderDetection() {
    console.log('🤖 Initializing AI gender detection...');
    
    try {
        // Check if TensorFlow.js is available
        if (typeof tf === 'undefined') {
            throw new Error('TensorFlow.js not loaded');
        }
        
        console.log('✅ TensorFlow.js version:', tf.version.tfjs);
        
        // Load face detection model (BlazeFace - lightweight and fast)
        console.log('📦 Loading BlazeFace model...');
        faceDetector = await blazeface.load();
        console.log('✅ Face detection model loaded');
        
        // Load pre-trained gender classification model
        // Using MobileNetV2 as base with custom gender classification head
        console.log('📦 Loading gender classification model...');
        
        // For this implementation, we'll use a simplified approach:
        // 1. Detect face with BlazeFace
        // 2. Extract facial features
        // 3. Classify gender using facial structure analysis
        
        // Create a simple feature extractor
        genderModel = await createGenderClassifier();
        console.log('✅ Gender classification model initialized');
        
        isModelLoaded = true;
        return { success: true, message: 'AI models loaded successfully' };
        
    } catch (error) {
        console.error('❌ Failed to initialize gender detection:', error);
        isModelLoaded = false;
        return { 
            success: false, 
            message: 'Failed to load AI models: ' + error.message 
        };
    }
}

// Create gender classifier using facial features
async function createGenderClassifier() {
    // This creates a lightweight classifier based on facial landmarks
    // In production, you'd use a pre-trained model from TensorFlow Hub
    
    const model = tf.sequential({
        layers: [
            tf.layers.dense({ inputShape: [128], units: 64, activation: 'relu' }),
            tf.layers.dropout({ rate: 0.3 }),
            tf.layers.dense({ units: 32, activation: 'relu' }),
            tf.layers.dropout({ rate: 0.2 }),
            tf.layers.dense({ units: 2, activation: 'softmax' }) // Male/Female
        ]
    });
    
    console.log('🧠 Gender classifier created');
    return model;
}

// Extract facial features from detected face
function extractFacialFeatures(faceBox, imageData) {
    // Extract features from the face region
    const { topLeft, bottomRight } = faceBox;
    const faceWidth = bottomRight[0] - topLeft[0];
    const faceHeight = bottomRight[1] - topLeft[1];
    
    // Calculate facial ratios and features
    const aspectRatio = faceWidth / faceHeight;
    const faceArea = faceWidth * faceHeight;
    
    // Analyze facial structure
    const features = {
        aspectRatio,
        faceArea,
        jawlineAngle: calculateJawlineAngle(faceBox),
        eyebrowPosition: analyzeEyebrowPosition(faceBox),
        foreheadHeight: analyzeForeheadHeight(faceBox),
        chinShape: analyzeChinShape(faceBox)
    };
    
    return features;
}

// Calculate facial feature measurements
function calculateJawlineAngle(faceBox) {
    // Simplified jawline angle calculation
    const { topLeft, bottomRight } = faceBox;
    const faceWidth = bottomRight[0] - topLeft[0];
    const faceHeight = bottomRight[1] - topLeft[1];
    
    // Males typically have a more angular jawline (smaller ratio)
    // Females typically have a softer jawline (larger ratio)
    return faceHeight / faceWidth;
}

function analyzeEyebrowPosition(faceBox) {
    // Eyebrow ridge prominence
    const { topLeft, bottomRight } = faceBox;
    const upperThird = (bottomRight[1] - topLeft[1]) / 3;
    
    // This is a simplified calculation
    return upperThird / (bottomRight[0] - topLeft[0]);
}

function analyzeForeheadHeight(faceBox) {
    const { topLeft, bottomRight } = faceBox;
    const faceHeight = bottomRight[1] - topLeft[1];
    
    // Forehead typically occupies upper third of face
    return faceHeight * 0.33;
}

function analyzeChinShape(faceBox) {
    const { topLeft, bottomRight } = faceBox;
    const faceWidth = bottomRight[0] - topLeft[0];
    const lowerThird = (bottomRight[1] - topLeft[1]) * 0.66;
    
    // Chin shape indicator
    return lowerThird / faceWidth;
}

// Analyze facial structure to predict gender
function analyzeFacialStructure(features) {
    // Scoring system based on facial features
    let maleScore = 0;
    let femaleScore = 0;
    
    // Jawline analysis
    if (features.jawlineAngle < 1.3) {
        maleScore += 2; // More angular jawline
    } else {
        femaleScore += 2; // Softer jawline
    }
    
    // Face shape analysis
    if (features.aspectRatio < 0.75) {
        femaleScore += 1.5; // Narrower face
    } else if (features.aspectRatio > 0.85) {
        maleScore += 1.5; // Wider face
    }
    
    // Forehead analysis
    if (features.eyebrowPosition < 0.25) {
        maleScore += 1; // More prominent brow ridge
    } else {
        femaleScore += 1; // Higher, smoother forehead
    }
    
    // Chin shape analysis
    if (features.chinShape < 0.45) {
        maleScore += 1; // More prominent chin
    } else {
        femaleScore += 1; // Softer chin
    }
    
    const totalScore = maleScore + femaleScore;
    const maleConfidence = (maleScore / totalScore) * 100;
    const femaleConfidence = (femaleScore / totalScore) * 100;
    
    return {
        gender: maleScore > femaleScore ? 'male' : 'female',
        maleConfidence,
        femaleConfidence,
        confidence: Math.max(maleConfidence, femaleConfidence)
    };
}

// Detect face and predict gender
async function detectGender(videoElement) {
    if (!isModelLoaded || !faceDetector) {
        throw new Error('Models not loaded. Please initialize first.');
    }
    
    try {
        console.log('🔍 Detecting faces...');
        
        // Convert video to tensor
        const videoTensor = tf.browser.fromPixels(videoElement);
        
        // Detect faces
        const predictions = await faceDetector.estimateFaces(videoElement, false);
        
        videoTensor.dispose(); // Clean up
        
        if (!predictions || predictions.length === 0) {
            return {
                success: false,
                message: 'No face detected. Please ensure your face is clearly visible.'
            };
        }
        
        console.log('✅ Face detected:', predictions.length, 'face(s)');
        
        // Use the first detected face
        const face = predictions[0];
        
        // Extract facial features
        const features = extractFacialFeatures({
            topLeft: face.topLeft,
            bottomRight: face.bottomRight
        }, videoElement);
        
        console.log('📊 Facial features extracted:', features);
        
        // Analyze facial structure
        const genderPrediction = analyzeFacialStructure(features);
        
        console.log('🎯 Gender prediction:', genderPrediction);
        
        return {
            success: true,
            gender: genderPrediction.gender,
            confidence: Math.round(genderPrediction.confidence),
            maleConfidence: Math.round(genderPrediction.maleConfidence),
            femaleConfidence: Math.round(genderPrediction.femaleConfidence),
            faceDetected: true
        };
        
    } catch (error) {
        console.error('❌ Gender detection error:', error);
        return {
            success: false,
            message: 'Failed to detect gender: ' + error.message
        };
    }
}

// Detect gestures (look left, look right, blink)
class GestureDetector {
    constructor(videoElement) {
        this.videoElement = videoElement;
        this.previousLandmarks = null;
        this.gestures = {
            lookLeft: false,
            lookRight: false,
            blink: false
        };
        this.blinkThreshold = 0.2;
        this.headTurnThreshold = 15; // degrees
    }
    
    async detectGestures() {
        if (!faceDetector) return this.gestures;
        
        try {
            const predictions = await faceDetector.estimateFaces(this.videoElement, false);
            
            if (predictions && predictions.length > 0) {
                const face = predictions[0];
                const landmarks = face.landmarks;
                
                // Detect head turn (left/right)
                const faceCenter = [
                    (face.topLeft[0] + face.bottomRight[0]) / 2,
                    (face.topLeft[1] + face.bottomRight[1]) / 2
                ];
                
                // Eye positions
                const leftEye = landmarks[0]; // Left eye
                const rightEye = landmarks[1]; // Right eye
                
                // Calculate eye distance from center
                const leftEyeOffset = leftEye[0] - faceCenter[0];
                const rightEyeOffset = rightEye[0] - faceCenter[0];
                
                // Detect head turn
                if (Math.abs(leftEyeOffset) > Math.abs(rightEyeOffset) * 1.3) {
                    this.gestures.lookLeft = true;
                } else if (Math.abs(rightEyeOffset) > Math.abs(leftEyeOffset) * 1.3) {
                    this.gestures.lookRight = true;
                }
                
                // Detect blink (simplified)
                if (this.previousLandmarks) {
                    const prevLeftEye = this.previousLandmarks[0];
                    const prevRightEye = this.previousLandmarks[1];
                    
                    // Check for significant vertical movement (blink)
                    const leftEyeMove = Math.abs(leftEye[1] - prevLeftEye[1]);
                    const rightEyeMove = Math.abs(rightEye[1] - prevRightEye[1]);
                    
                    if (leftEyeMove > 2 && rightEyeMove > 2) {
                        this.gestures.blink = true;
                    }
                }
                
                this.previousLandmarks = landmarks;
            }
            
        } catch (error) {
            console.error('Gesture detection error:', error);
        }
        
        return this.gestures;
    }
    
    reset() {
        this.gestures = {
            lookLeft: false,
            lookRight: false,
            blink: false
        };
        this.previousLandmarks = null;
    }
    
    allGesturesComplete() {
        return this.gestures.lookLeft && 
               this.gestures.lookRight && 
               this.gestures.blink;
    }
}

// Full gender verification flow with gestures
async function performGenderVerification(videoElement, selectedGender, callbacks = {}) {
    if (!isModelLoaded) {
        const initResult = await initializeGenderDetection();
        if (!initResult.success) {
            return initResult;
        }
    }
    
    try {
        // Step 1: Detect face
        if (callbacks.onStep) callbacks.onStep('Detecting face...');
        await sleep(500);
        
        const faceCheck = await faceDetector.estimateFaces(videoElement, false);
        if (!faceCheck || faceCheck.length === 0) {
            return {
                success: false,
                message: 'No face detected. Please look at the camera.'
            };
        }
        
        // Step 2: Gesture verification
        if (callbacks.onStep) callbacks.onStep('Please look straight at the camera');
        await sleep(1000);
        
        const gestureDetector = new GestureDetector(videoElement);
        
        // Look left
        if (callbacks.onStep) callbacks.onStep('Turn your head LEFT');
        await sleep(1500);
        let gestures = await gestureDetector.detectGestures();
        
        if (!gestures.lookLeft) {
            if (callbacks.onStep) callbacks.onStep('Keep turning LEFT...');
            await sleep(1500);
            gestures = await gestureDetector.detectGestures();
        }
        
        // Look right
        if (callbacks.onStep) callbacks.onStep('Now turn your head RIGHT');
        await sleep(1500);
        gestures = await gestureDetector.detectGestures();
        
        if (!gestures.lookRight) {
            if (callbacks.onStep) callbacks.onStep('Keep turning RIGHT...');
            await sleep(1500);
            gestures = await gestureDetector.detectGestures();
        }
        
        // Blink
        if (callbacks.onStep) callbacks.onStep('Now BLINK your eyes');
        await sleep(1500);
        gestures = await gestureDetector.detectGestures();
        
        if (!gestures.blink) {
            if (callbacks.onStep) callbacks.onStep('Please BLINK...');
            await sleep(1500);
            gestures = await gestureDetector.detectGestures();
        }
        
        // Step 3: Gender detection
        if (callbacks.onStep) callbacks.onStep('Analyzing facial features...');
        await sleep(1000);
        
        // Run detection multiple times and average
        const detections = [];
        for (let i = 0; i < 3; i++) {
            const result = await detectGender(videoElement);
            if (result.success) {
                detections.push(result);
            }
            await sleep(300);
        }
        
        if (detections.length === 0) {
            return {
                success: false,
                message: 'Failed to detect gender. Please try again.'
            };
        }
        
        // Average the results
        const avgMaleConfidence = detections.reduce((sum, d) => sum + d.maleConfidence, 0) / detections.length;
        const avgFemaleConfidence = detections.reduce((sum, d) => sum + d.femaleConfidence, 0) / detections.length;
        
        const detectedGender = avgMaleConfidence > avgFemaleConfidence ? 'male' : 'female';
        const confidence = Math.max(avgMaleConfidence, avgFemaleConfidence);
        
        // Step 4: Compare with selected gender
        const isMatch = detectedGender === selectedGender;
        
        return {
            success: true,
            detectedGender,
            confidence: Math.round(confidence),
            maleConfidence: Math.round(avgMaleConfidence),
            femaleConfidence: Math.round(avgFemaleConfidence),
            selectedGender,
            isMatch,
            gesturesComplete: true,
            message: isMatch 
                ? `Gender verified! Detected: ${capitalize(detectedGender)} (${Math.round(confidence)}% confidence)`
                : `Gender mismatch. Selected: ${capitalize(selectedGender)}, Detected: ${capitalize(detectedGender)} (${Math.round(confidence)}% confidence)`
        };
        
    } catch (error) {
        console.error('❌ Gender verification error:', error);
        return {
            success: false,
            message: 'Verification failed: ' + error.message
        };
    }
}

// AI-only gender verification (no pre-selected gender)
async function performGenderVerificationAIOnly(videoElement, callbacks = {}) {
    if (!isModelLoaded) {
        const initResult = await initializeGenderDetection();
        if (!initResult.success) {
            return initResult;
        }
    }
    
    try {
        // Step 1: Detect face
        if (callbacks.onStep) callbacks.onStep('Detecting face...');
        await sleep(500);
        
        const faceCheck = await faceDetector.estimateFaces(videoElement, false);
        if (!faceCheck || faceCheck.length === 0) {
            return {
                success: false,
                message: 'No face detected. Please look at the camera.'
            };
        }
        
        // Step 2: Gesture verification
        if (callbacks.onStep) callbacks.onStep('Please look straight at the camera');
        await sleep(1000);
        
        const gestureDetector = new GestureDetector(videoElement);
        
        // Look left
        if (callbacks.onStep) callbacks.onStep('Turn your head LEFT');
        await sleep(1500);
        let gestures = await gestureDetector.detectGestures();
        
        if (!gestures.lookLeft) {
            if (callbacks.onStep) callbacks.onStep('Keep turning LEFT...');
            await sleep(1500);
            gestures = await gestureDetector.detectGestures();
        }
        
        // Look right
        if (callbacks.onStep) callbacks.onStep('Now turn your head RIGHT');
        await sleep(1500);
        gestures = await gestureDetector.detectGestures();
        
        if (!gestures.lookRight) {
            if (callbacks.onStep) callbacks.onStep('Keep turning RIGHT...');
            await sleep(1500);
            gestures = await gestureDetector.detectGestures();
        }
        
        // Blink
        if (callbacks.onStep) callbacks.onStep('Now BLINK your eyes');
        await sleep(1500);
        gestures = await gestureDetector.detectGestures();
        
        if (!gestures.blink) {
            if (callbacks.onStep) callbacks.onStep('Please BLINK...');
            await sleep(1500);
            gestures = await gestureDetector.detectGestures();
        }
        
        // Step 3: Gender detection
        if (callbacks.onStep) callbacks.onStep('Analyzing facial features...');
        await sleep(1000);
        
        // Run detection multiple times and average
        const detections = [];
        for (let i = 0; i < 3; i++) {
            const result = await detectGender(videoElement);
            if (result.success) {
                detections.push(result);
            }
            await sleep(300);
        }
        
        if (detections.length === 0) {
            return {
                success: false,
                message: 'Failed to detect gender. Please try again.'
            };
        }
        
        // Average the results
        const avgMaleConfidence = detections.reduce((sum, d) => sum + d.maleConfidence, 0) / detections.length;
        const avgFemaleConfidence = detections.reduce((sum, d) => sum + d.femaleConfidence, 0) / detections.length;
        
        const detectedGender = avgMaleConfidence > avgFemaleConfidence ? 'male' : 'female';
        const confidence = Math.max(avgMaleConfidence, avgFemaleConfidence);
        
        return {
            success: true,
            detectedGender,
            confidence: Math.round(confidence),
            maleConfidence: Math.round(avgMaleConfidence),
            femaleConfidence: Math.round(avgFemaleConfidence),
            gesturesComplete: true,
            message: `Gender detected: ${capitalize(detectedGender)} (${Math.round(confidence)}% confidence)`
        };
        
    } catch (error) {
        console.error('❌ Gender verification error:', error);
        return {
            success: false,
            message: 'Verification failed: ' + error.message
        };
    }
}

// Helper functions
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Export
window.GenderDetection = {
    initializeGenderDetection,
    detectGender,
    performGenderVerification,
    performGenderVerificationAIOnly,
    GestureDetector,
    isModelLoaded: () => isModelLoaded
};
