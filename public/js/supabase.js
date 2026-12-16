// Supabase Configuration
// This is a plain HTML/JavaScript project (not Vite/Node)
// Credentials are configured directly here, not from environment variables

const SUPABASE_URL = 'https://amjwayxepayrlvsutshu.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFtandheXhlcGF5cmx2c3V0c2h1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4OTQ1ODcsImV4cCI6MjExMjQ3MDU4N30.oViFSnlnisXH-JSqBZGM5kT0sLgL3F7dxjsv4YUMyxk';

// Store reference to Supabase library (from CDN)
const SupabaseLib = window.supabase;

// Initialize the actual Supabase client
let supabaseClient = null;

// Initialize client immediately when script loads
(function initSupabase() {
    try {
        // Check if Supabase library is loaded from CDN
        if (typeof SupabaseLib === 'undefined' || !SupabaseLib.createClient) {
            console.error('❌ Supabase library not loaded from CDN');
            console.error('Make sure <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script> is included before this file');
            return;
        }

        // Check if credentials are configured
        if (!SUPABASE_URL || SUPABASE_URL === 'YOUR_SUPABASE_URL') {
            console.error('❌ SUPABASE_URL not configured');
            return;
        }

        if (!SUPABASE_ANON_KEY || SUPABASE_ANON_KEY === 'YOUR_SUPABASE_ANON_KEY') {
            console.error('❌ SUPABASE_ANON_KEY not configured');
            return;
        }

        // Create the actual Supabase client using the CDN library
        supabaseClient = SupabaseLib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        
        // Verify the client was created correctly
        if (!supabaseClient || !supabaseClient.auth || typeof supabaseClient.from !== 'function') {
            console.error('❌ Supabase client creation failed - client is invalid');
            console.error('Client:', supabaseClient);
            return;
        }

        console.log('✅ Supabase client initialized successfully');
        console.log('   URL:', SUPABASE_URL);
        console.log('   Client has auth:', !!supabaseClient.auth);
        console.log('   Client has from:', typeof supabaseClient.from === 'function');
        console.log('   Client has auth.getSession:', typeof supabaseClient.auth.getSession === 'function');
        console.log('   Client has auth.signInWithOAuth:', typeof supabaseClient.auth.signInWithOAuth === 'function');
        
        // Export globally for access from other modules
        window.supabaseClient = supabaseClient;
        
    } catch (error) {
        console.error('❌ Error initializing Supabase client:', error);
        console.error('Error details:', error.message);
    }
})();

// STUN servers for WebRTC (free public STUN servers)
const ICE_SERVERS = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' }
    ]
};

// Note: For production deployment, you MUST configure TURN servers
// STUN servers only work for direct connections
// TURN servers are required for users behind restrictive NATs/firewalls
// Recommended services: Twilio, Xirsys, or self-hosted Coturn
// 
// Example TURN configuration:
// {
//     urls: 'turn:your-turn-server.com:3478',
//     username: 'username',
//     credential: 'password'
// }

// Get Supabase client instance
function getSupabaseClient() {
    if (!supabaseClient) {
        console.error('❌ Supabase client not initialized');
        return null;
    }
    return supabaseClient;
}

// Check if Supabase is configured and initialized
function isSupabaseConfigured() {
    return supabaseClient !== null && 
           supabaseClient.auth !== undefined &&
           typeof supabaseClient.from === 'function';
}

// Get current user
async function getCurrentUser() {
    if (!supabaseClient) {
        console.error('Cannot get user: Supabase client not initialized');
        return null;
    }
    
    try {
        const { data: { user }, error } = await supabaseClient.auth.getUser();
        if (error) throw error;
        return user;
    } catch (error) {
        console.error('Error getting current user:', error);
        return null;
    }
}

// Get user profile
async function getUserProfile(userId) {
    if (!supabaseClient) {
        console.error('Cannot get profile: Supabase client not initialized');
        return null;
    }
    
    try {
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();
        
        if (error) throw error;
        return data;
    } catch (error) {
        console.error('Error getting user profile:', error);
        return null;
    }
}

// Check authentication and redirect if needed
async function checkAuth(requireComplete = false) {
    const user = await getCurrentUser();
    
    if (!user) {
        window.location.href = '/login';
        return null;
    }
    
    if (requireComplete) {
        const profile = await getUserProfile(user.id);
        if (!profile || !profile.is_profile_complete) {
            window.location.href = '/profile';
            return null;
        }
        
        // Check if user is banned or suspended
        if (profile.account_status !== 'active') {
            alert('Your account has been suspended. Please contact support.');
            await supabaseClient.auth.signOut();
            window.location.href = '/login';
            return null;
        }
    }
    
    return user;
}

// Update user heartbeat
async function updateHeartbeat(userId) {
    if (!supabaseClient) return;
    
    try {
        await supabaseClient
            .from('active_sessions')
            .upsert({
                user_id: userId,
                last_heartbeat: new Date().toISOString()
            }, {
                onConflict: 'user_id',
                ignoreDuplicates: false
            });
    } catch (error) {
        console.error('[Heartbeat] Error updating:', error);
    }
}

// Start heartbeat interval
function startHeartbeat(userId) {
    // Update immediately
    updateHeartbeat(userId);
    
    // Then update every 30 seconds
    return setInterval(() => {
        updateHeartbeat(userId);
    }, 30000);
}

// Log out user
async function logout() {
    if (!supabaseClient) {
        console.error('Cannot logout: Supabase client not initialized');
        window.location.href = '/';
        return;
    }
    
    try {
        const user = await getCurrentUser();
        if (user) {
            // Clean up session
            await supabaseClient
                .from('active_sessions')
                .delete()
                .eq('user_id', user.id);
        }
        
        await supabaseClient.auth.signOut();
        window.location.href = '/';
    } catch (error) {
        console.error('Error logging out:', error);
    }
}

// Show notification (browser notification if permitted)
function showNotification(title, message, type = 'info') {
    // Check if browser supports notifications and user granted permission
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, {
            body: message,
            icon: '/assets/logo.png',
            badge: '/assets/logo.png'
        });
    } else {
        // Fallback to alert for important messages
        if (type === 'error' || type === 'warning') {
            alert(`${title}\n\n${message}`);
        } else {
            console.log(`${title}: ${message}`);
        }
    }
}

// Request notification permission
async function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        try {
            const permission = await Notification.requestPermission();
            return permission === 'granted';
        } catch (error) {
            console.error('Error requesting notification permission:', error);
            return false;
        }
    }
    return Notification.permission === 'granted';
}

// Export functions for use in other files
window.SupabaseHelper = {
    getSupabaseClient,
    isSupabaseConfigured,
    getCurrentUser,
    getUserProfile,
    checkAuth,
    updateHeartbeat,
    startHeartbeat,
    logout,
    showNotification,
    requestNotificationPermission
};

// DO NOT overwrite window.supabase - it's the CDN library itself
// The actual client instance is at window.supabaseClient
