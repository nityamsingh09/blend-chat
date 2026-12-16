// Profile management for Bliend Chat

// Get Supabase client safely
function getClient() {
    if (window.supabaseClient) {
        return window.supabaseClient;
    }
    if (window.SupabaseHelper && typeof window.SupabaseHelper.getSupabaseClient === 'function') {
        return window.SupabaseHelper.getSupabaseClient();
    }
    console.error('❌ Supabase client not found in profile.js');
    return null;
}

// Update or create user profile
async function updateUserProfile(profileData) {
    console.log('📝 ProfileHelper.updateUserProfile called with:', profileData);
    
    try {
        // Get Supabase client
        const client = getClient();
        if (!client) {
            const error = 'Supabase client not initialized. Please refresh the page.';
            console.error('❌', error);
            return {
                success: false,
                message: error
            };
        }

        console.log('✅ Supabase client retrieved');

        // Get current user - use the client directly
        let user = null;
        try {
            const { data: { user: authUser }, error: authError } = await client.auth.getUser();
            if (authError) {
                console.error('❌ Auth error:', authError);
                throw new Error('Authentication error: ' + authError.message);
            }
            user = authUser;
        } catch (authErr) {
            console.error('❌ Failed to get user:', authErr);
            return {
                success: false,
                message: 'No authenticated user. Please log in again.'
            };
        }

        if (!user) {
            console.error('❌ No user found');
            return {
                success: false,
                message: 'No authenticated user. Please log in again.'
            };
        }
        
        console.log('👤 Current user ID:', user.id);
        console.log('👤 Current user email:', user.email);
        
        // Validate required fields
        if (!profileData.name || profileData.name.trim().length === 0) {
            console.warn('⚠️ Name validation failed');
            return {
                success: false,
                message: 'Name is required and cannot be empty'
            };
        }
        
        if (!profileData.gender || (profileData.gender !== 'male' && profileData.gender !== 'female')) {
            console.warn('⚠️ Gender validation failed');
            return {
                success: false,
                message: 'Please select a valid gender'
            };
        }
        
        if (!profileData.date_of_birth) {
            console.warn('⚠️ Date of birth validation failed');
            return {
                success: false,
                message: 'Date of birth is required'
            };
        }
        
        // Validate age (must be 18+)
        const birthDate = new Date(profileData.date_of_birth);
        const today = new Date();
        
        // Calculate age more accurately
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDiff = today.getMonth() - birthDate.getMonth();
        const dayDiff = today.getDate() - birthDate.getDate();
        
        // Adjust age if birthday hasn't occurred this year
        if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
            age--;
        }
        
        console.log('📅 Calculated age:', age);
        
        if (age < 18) {
            console.warn('⚠️ Age validation failed: User is', age, 'years old');
            return {
                success: false,
                message: 'You must be at least 18 years old to use Bliend Chat. Your age: ' + age
            };
        }
        
        // Check if future date
        if (birthDate > today) {
            console.warn('⚠️ Date validation failed: Future date');
            return {
                success: false,
                message: 'Date of birth cannot be in the future'
            };
        }
        
        // UPSERT the profile row
        // This handles both initial profile creation and updates
        const profileUpdate = {
            id: user.id,  // Required for UPSERT to match the row
            name: profileData.name.trim(),
            gender: profileData.gender,
            date_of_birth: profileData.date_of_birth,
            is_profile_complete: true,
            updated_at: new Date().toISOString()
        };
        
        // Add AI verification fields if provided
        if (profileData.gender_verified_by_ai !== undefined) {
            profileUpdate.gender_verified_by_ai = profileData.gender_verified_by_ai;
        }
        if (profileData.gender_confidence !== undefined) {
            profileUpdate.gender_confidence = profileData.gender_confidence;
        }
        if (profileData.gender_verified_at) {
            profileUpdate.gender_verified_at = profileData.gender_verified_at;
        }
        
        // Add face-api.js specific fields
        if (profileData.gender_model) {
            profileUpdate.gender_model = profileData.gender_model;
        }
        if (profileData.gender_probability !== undefined) {
            profileUpdate.gender_probability = profileData.gender_probability;
        }
        if (profileData.gender_detection_frames !== undefined) {
            profileUpdate.gender_detection_frames = profileData.gender_detection_frames;
        }
        if (profileData.gender_estimated_at) {
            profileUpdate.gender_estimated_at = profileData.gender_estimated_at;
        }
        
        // Add liveness verification fields (optional)
        if (profileData.liveness_verified !== undefined) {
            profileUpdate.liveness_verified = profileData.liveness_verified;
        }
        if (profileData.liveness_real_score !== undefined) {
            profileUpdate.liveness_real_score = profileData.liveness_real_score;
        }
        if (profileData.liveness_paper_score !== undefined) {
            profileUpdate.liveness_paper_score = profileData.liveness_paper_score;
        }
        if (profileData.liveness_screen_score !== undefined) {
            profileUpdate.liveness_screen_score = profileData.liveness_screen_score;
        }
        if (profileData.liveness_challenges_completed) {
            profileUpdate.liveness_challenges_completed = profileData.liveness_challenges_completed;
        }
        if (profileData.liveness_verification_at) {
            profileUpdate.liveness_verification_at = profileData.liveness_verification_at;
        }
        
        console.log('💾 Upserting profile with data:', profileUpdate);
        console.log('👤 For user ID:', user.id);
        
        // Use UPSERT to insert or update the profile
        // onConflict: 'id' means update if id exists, insert otherwise
        const { data, error } = await client
            .from('profiles')
            .upsert(profileUpdate, {
                onConflict: 'id',
                returning: 'representation'
            })
            .select()
            .single();
        
        if (error) {
            console.error('❌ Database error details:', {
                code: error.code,
                message: error.message,
                details: error.details,
                hint: error.hint,
                statusCode: error.statusCode
            });
            
            console.error('❌ Update payload was:', profileUpdate);
            console.error('❌ User ID was:', user.id);
            
            // Provide specific error messages based on error code
            let userMessage = 'Failed to save profile: ' + error.message;
            
            if (error.code === '42501' || error.message.includes('permission denied')) {
                userMessage = 'Permission denied. Database policies may need updating. Please run the SQL fix or contact support.';
            } else if (error.code === '23505') {
                userMessage = 'A profile with this information already exists.';
            } else if (error.code === '23514') {
                userMessage = 'Invalid data: ' + error.message + '. Please check your date of birth is at least 18 years ago.';
            } else if (error.message.includes('permission')) {
                userMessage = 'Permission denied. Database policies may need to be updated. Please contact support.';
            } else if (error.message.includes('violates check constraint')) {
                userMessage = 'Invalid data. Please ensure your date of birth makes you at least 18 years old.';
            }
            
            return {
                success: false,
                message: userMessage,
                error: error
            };
        }
        
        if (!data) {
            console.error('❌ No data returned from update operation');
            console.error('This usually means no rows matched the WHERE condition');
            console.error('User ID used:', user.id);
            
            return {
                success: false,
                message: 'Profile update completed but no data returned. The profile row may not exist. Please contact support.'
            };
        }
        
        console.log('✅ Profile saved successfully:', data);
        
        return {
            success: true,
            message: 'Profile updated successfully!',
            data: data
        };
    } catch (error) {
        console.error('❌ Unexpected error in updateUserProfile:', error);
        console.error('Error stack:', error.stack);
        
        // Provide more specific error messages
        let message = 'Failed to update profile';
        
        if (error.message.includes('permission denied')) {
            message = 'Permission denied. Please try logging out and logging in again.';
        } else if (error.message.includes('row-level security')) {
            message = 'Security policy error. Please contact support.';
        } else if (error.message.includes('Authentication')) {
            message = error.message;
        } else if (error.message) {
            message = error.message;
        }
        
        return {
            success: false,
            message: message,
            error: error
        };
    }
}

// Get user profile
async function getProfile(userId) {
    console.log('👤 Getting profile for user:', userId);
    
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        const { data, error } = await client
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();
        
        if (error) {
            console.error('❌ Get profile error:', error);
            throw error;
        }
        
        console.log('✅ Profile retrieved:', data);
        return { success: true, data };
    } catch (error) {
        console.error('❌ Get profile error:', error);
        return { 
            success: false, 
            message: error.message || 'Failed to get profile'
        };
    }
}

// Delete user account
async function deleteAccount() {
    console.log('🗑️ Deleting account...');
    
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        const user = await SupabaseHelper.getCurrentUser();
        if (!user) {
            throw new Error('No authenticated user');
        }
        
        console.log('👤 Marking account as deleted for user:', user.id);
        
        // Note: Actual user deletion requires calling Supabase Admin API
        // from a secure backend/edge function, not from client
        // For now, we'll just mark the profile as deleted and sign out
        
        const { error } = await client
            .from('profiles')
            .update({
                account_status: 'banned',
                name: '[Deleted User]',
                updated_at: new Date().toISOString()
            })
            .eq('id', user.id);
        
        if (error) {
            console.error('❌ Update profile error:', error);
            throw error;
        }
        
        console.log('✅ Profile marked as deleted, signing out...');
        
        // Sign out
        await client.auth.signOut();
        
        return {
            success: true,
            message: 'Account deleted successfully'
        };
    } catch (error) {
        console.error('❌ Delete account error:', error);
        return {
            success: false,
            message: error.message || 'Failed to delete account'
        };
    }
}

// Camera and face detection functions
// Note: cameraStream variable moved to individual pages that use it

// Request camera permission
async function requestCameraPermission() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                facingMode: 'user',
                width: { ideal: 1280 },
                height: { ideal: 720 }
            }, 
            audio: false 
        });
        
        return {
            success: true,
            stream: stream
        };
    } catch (error) {
        console.error('Camera permission error:', error);
        
        let message = 'Failed to access camera';
        if (error.name === 'NotAllowedError') {
            message = 'Camera permission denied. Please allow camera access in your browser settings.';
        } else if (error.name === 'NotFoundError') {
            message = 'No camera found. Please connect a camera and try again.';
        }
        
        return {
            success: false,
            message: message
        };
    }
}

// Stop camera stream
function stopCamera(stream) {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
}

// Basic face detection using browser APIs
// Note: This is a placeholder. For production, consider using:
// - TensorFlow.js with face detection models
// - MediaPipe Face Detection
// - Face-api.js
async function detectFace(videoElement) {
    // This is a simplified placeholder
    // In production, integrate a proper face detection library
    
    return new Promise((resolve) => {
        // Simulate face detection check
        // In real implementation, this would use ML models
        
        setTimeout(() => {
            // For now, we assume face is detected if video is playing
            const isPlaying = videoElement.currentTime > 0 && 
                            !videoElement.paused && 
                            !videoElement.ended && 
                            videoElement.readyState > 2;
            
            resolve({
                detected: isPlaying,
                confidence: isPlaying ? 0.85 : 0
            });
        }, 1000);
    });
}

// Liveness check (blink detection)
// Note: This is a placeholder for demonstration
async function checkLiveness(videoElement, duration = 5000) {
    return new Promise((resolve) => {
        let blinkCount = 0;
        let previousBrightness = null;
        
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        canvas.width = videoElement.videoWidth;
        canvas.height = videoElement.videoHeight;
        
        const interval = setInterval(() => {
            // Draw current frame
            ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
            
            // Get image data
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            
            // Calculate average brightness
            let totalBrightness = 0;
            for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                totalBrightness += (r + g + b) / 3;
            }
            const avgBrightness = totalBrightness / (data.length / 4);
            
            // Detect significant brightness change (potential blink)
            if (previousBrightness !== null) {
                const diff = Math.abs(avgBrightness - previousBrightness);
                if (diff > 5) { // Threshold for blink detection
                    blinkCount++;
                }
            }
            
            previousBrightness = avgBrightness;
        }, 200);
        
        setTimeout(() => {
            clearInterval(interval);
            
            // Consider liveness passed if at least one blink detected
            // In production, use more sophisticated algorithms
            resolve({
                passed: blinkCount >= 1,
                blinkCount: blinkCount
            });
        }, duration);
    });
}

// Combined face verification flow
async function performFaceVerification(videoElement, callbacks = {}) {
    try {
        // Step 1: Detect face
        if (callbacks.onStep) callbacks.onStep('Detecting face...');
        
        const faceDetection = await detectFace(videoElement);
        
        if (!faceDetection.detected) {
            return {
                success: false,
                message: 'No face detected. Please ensure your face is clearly visible.'
            };
        }
        
        // Step 2: Liveness check
        if (callbacks.onStep) callbacks.onStep('Checking liveness... Please blink naturally.');
        
        const livenessCheck = await checkLiveness(videoElement, 5000);
        
        if (!livenessCheck.passed) {
            return {
                success: false,
                message: 'Liveness check failed. Please blink naturally and try again.'
            };
        }
        
        return {
            success: true,
            message: 'Face verification successful!',
            data: {
                faceDetected: true,
                livenessVerified: true
            }
        };
    } catch (error) {
        console.error('Face verification error:', error);
        return {
            success: false,
            message: 'Face verification failed. Please try again.'
        };
    }
}

// Export functions
window.ProfileHelper = {
    updateUserProfile,
    getProfile,
    deleteAccount,
    requestCameraPermission,
    stopCamera,
    detectFace,
    checkLiveness,
    performFaceVerification
};
