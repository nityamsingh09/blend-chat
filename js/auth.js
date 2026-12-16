// Authentication handlers for Bliend Chat

// Get Supabase client safely
function getClient() {
    // Try window.supabaseClient first (set by supabase.js)
    if (window.supabaseClient) {
        return window.supabaseClient;
    }
    
    // If SupabaseHelper is available, try that
    if (window.SupabaseHelper && typeof window.SupabaseHelper.getSupabaseClient === 'function') {
        return window.SupabaseHelper.getSupabaseClient();
    }
    
    console.error('❌ Supabase client not found. Make sure supabase.js is loaded before auth.js');
    return null;
}

// Sign up with email and password
async function signUpWithEmail(email, password, redirectUrl) {
    const client = getClient();
    if (!client) {
        return {
            success: false,
            message: 'Supabase client not initialized. Please refresh the page.'
        };
    }

    try {
        const { data, error } = await client.auth.signUp({
            email: email,
            password: password,
            options: {
                emailRedirectTo: redirectUrl || window.location.origin + '/profile'
            }
        });
        
        if (error) throw error;
        
        return {
            success: true,
            message: 'Verification email sent! Please check your inbox.',
            data: data
        };
    } catch (error) {
        console.error('Sign up error:', error);
        return {
            success: false,
            message: error.message || 'Failed to sign up'
        };
    }
}

// Sign in with email and password
async function signInWithEmail(email, password) {
    const client = getClient();
    if (!client) {
        return {
            success: false,
            message: 'Supabase client not initialized. Please refresh the page.'
        };
    }

    try {
        const { data, error } = await client.auth.signInWithPassword({
            email: email,
            password: password
        });
        
        if (error) throw error;
        
        // Check if email is verified
        if (!data.user.email_confirmed_at) {
            await client.auth.signOut();
            return {
                success: false,
                message: 'Please verify your email before logging in. Check your inbox for the verification link.'
            };
        }
        
        return {
            success: true,
            message: 'Login successful!',
            user: data.user
        };
    } catch (error) {
        console.error('Sign in error:', error);
        return {
            success: false,
            message: error.message || 'Failed to sign in'
        };
    }
}

// Sign in with Google OAuth
async function signInWithGoogle() {
    const client = getClient();
    if (!client) {
        return {
            success: false,
            message: 'Supabase client not initialized. Please refresh the page.'
        };
    }

    try {
        // Verify the method exists
        if (!client.auth.signInWithOAuth) {
            console.error('signInWithOAuth method not found on client.auth');
            console.error('Available auth methods:', Object.keys(client.auth));
            return {
                success: false,
                message: 'OAuth functionality not available. Please ensure Supabase is properly configured.'
            };
        }

        const { data, error } = await client.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: window.location.origin + '/profile',
                queryParams: {
                    access_type: 'offline',
                    prompt: 'consent'
                }
            }
        });
        
        if (error) throw error;
        
        return {
            success: true,
            message: 'Redirecting to Google...'
        };
    } catch (error) {
        console.error('Google sign in error:', error);
        return {
            success: false,
            message: error.message || 'Failed to sign in with Google'
        };
    }
}

// Send password reset email
async function sendPasswordResetEmail(email) {
    const client = getClient();
    if (!client) {
        return {
            success: false,
            message: 'Supabase client not initialized. Please refresh the page.'
        };
    }

    try {
        const { error } = await client.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin + '/reset-password'
        });
        
        if (error) throw error;
        
        return {
            success: true,
            message: 'Password reset email sent! Please check your inbox.'
        };
    } catch (error) {
        console.error('Password reset error:', error);
        return {
            success: false,
            message: error.message || 'Failed to send reset email'
        };
    }
}

// Update password (for password reset)
async function updatePassword(newPassword) {
    const client = getClient();
    if (!client) {
        return {
            success: false,
            message: 'Supabase client not initialized. Please refresh the page.'
        };
    }

    try {
        const { error } = await client.auth.updateUser({
            password: newPassword
        });
        
        if (error) throw error;
        
        return {
            success: true,
            message: 'Password updated successfully!'
        };
    } catch (error) {
        console.error('Password update error:', error);
        return {
            success: false,
            message: error.message || 'Failed to update password'
        };
    }
}

// Check session and handle OAuth callback
async function handleAuthCallback() {
    const client = getClient();
    if (!client) {
        console.error('❌ Cannot handle auth callback: Supabase not initialized');
        return { success: false, error: 'Supabase not initialized' };
    }

    try {
        console.log('🔐 Handling auth callback...');
        
        // Check URL for OAuth parameters
        const urlParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        
        // Check for OAuth errors first
        const error = urlParams.get('error') || hashParams.get('error');
        const errorDescription = urlParams.get('error_description') || hashParams.get('error_description');
        
        if (error) {
            console.error('❌ OAuth error in URL:', error, errorDescription);
            return {
                success: false,
                error: error,
                errorDescription: errorDescription
            };
        }
        
        // Check if there's a hash fragment (OAuth callback) or access_token
        const hasHash = window.location.hash && window.location.hash.length > 1;
        const accessToken = hashParams.get('access_token');
        
        if (hasHash || accessToken) {
            console.log('🔗 OAuth callback detected, getting session...');
            
            const { data, error: sessionError } = await client.auth.getSession();
            
            if (sessionError) {
                console.error('❌ Error getting session:', sessionError);
                return {
                    success: false,
                    error: sessionError.message
                };
            }
            
            if (data?.session) {
                console.log('✅ Session restored successfully:', data.session.user.email);
                return {
                    success: true,
                    session: data.session,
                    user: data.session.user
                };
            } else {
                console.log('⚠️ No session found in callback');
                return {
                    success: false,
                    error: 'No session found'
                };
            }
        }
        
        // No OAuth callback detected
        return { success: true, noCallback: true };
        
    } catch (error) {
        console.error('❌ Auth callback error:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// Initialize auth state listener
function initAuthListener() {
    const client = getClient();
    if (!client) {
        console.error('Cannot initialize auth listener: Supabase not initialized');
        return;
    }

    client.auth.onAuthStateChange((event, session) => {
        console.log('Auth state changed:', event);
        
        if (event === 'SIGNED_IN') {
            console.log('User signed in:', session?.user);
        } else if (event === 'SIGNED_OUT') {
            console.log('User signed out');
        } else if (event === 'PASSWORD_RECOVERY') {
            // User clicked reset password link
            window.location.href = '/reset-password';
        }
    });
}

// Validate email format
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Validate password strength
function validatePassword(password) {
    if (password.length < 8) {
        return { valid: false, message: 'Password must be at least 8 characters long' };
    }
    
    if (!/[A-Z]/.test(password)) {
        return { valid: false, message: 'Password must contain at least one uppercase letter' };
    }
    
    if (!/[a-z]/.test(password)) {
        return { valid: false, message: 'Password must contain at least one lowercase letter' };
    }
    
    if (!/[0-9]/.test(password)) {
        return { valid: false, message: 'Password must contain at least one number' };
    }
    
    return { valid: true, message: 'Password is strong' };
}

// Export functions
window.AuthHelper = {
    signUpWithEmail,
    signInWithEmail,
    signInWithGoogle,
    sendPasswordResetEmail,
    updatePassword,
    handleAuthCallback,
    initAuthListener,
    isValidEmail,
    validatePassword
};
