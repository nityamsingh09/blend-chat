// Community Statistics Helper
// Fetches and displays aggregate community statistics on the dashboard

// Get Supabase client safely
function getClient() {
    if (window.supabaseClient) {
        return window.supabaseClient;
    }
    if (window.SupabaseHelper && typeof window.SupabaseHelper.getSupabaseClient === 'function') {
        return window.SupabaseHelper.getSupabaseClient();
    }
    console.error('❌ [CommunityStats] Supabase client not found');
    return null;
}

// Fetch community statistics from secure RPC
async function fetchCommunityStats() {
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }

        console.log('[CommunityStats] Fetching statistics...');

        // Call secure RPC function
        const { data, error } = await client
            .rpc('get_community_stats');

        if (error) {
            console.error('[CommunityStats] RPC error:', error);
            throw error;
        }

        // RPC returns an array with one row
        const stats = data && data.length > 0 ? data[0] : null;

        if (!stats) {
            console.warn('[CommunityStats] No data returned');
            return {
                total_members: 0,
                male_members: 0,
                female_members: 0,
                users_online: 0
            };
        }

        console.log('[CommunityStats] ✓ Statistics loaded:', stats);

        return {
            total_members: parseInt(stats.total_members) || 0,
            male_members: parseInt(stats.male_members) || 0,
            female_members: parseInt(stats.female_members) || 0,
            users_online: parseInt(stats.users_online) || 0
        };

    } catch (error) {
        console.error('[CommunityStats] Fetch failed:', error);
        // Return zeros on error - don't break the UI
        return {
            total_members: 0,
            male_members: 0,
            female_members: 0,
            users_online: 0
        };
    }
}

// Update dashboard UI with statistics
function updateStatsDisplay(stats) {
    // Update Users Online
    const onlineElement = document.getElementById('onlineUsers');
    if (onlineElement) {
        onlineElement.textContent = stats.users_online.toLocaleString();
    }

    // Update Total Members
    const totalElement = document.getElementById('totalMembers');
    if (totalElement) {
        totalElement.textContent = stats.total_members.toLocaleString();
    }

    // Update Male Members
    const maleElement = document.getElementById('maleMembers');
    if (maleElement) {
        maleElement.textContent = stats.male_members.toLocaleString();
    }

    // Update Female Members
    const femaleElement = document.getElementById('femaleMembers');
    if (femaleElement) {
        femaleElement.textContent = stats.female_members.toLocaleString();
    }

    console.log('[CommunityStats] ✓ Display updated');
}

// Set loading state for all stat cards
function setLoadingState() {
    const elements = [
        'onlineUsers',
        'totalMembers',
        'maleMembers',
        'femaleMembers'
    ];

    elements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = '...';
        }
    });
}

// Set error state for all stat cards
function setErrorState() {
    const elements = [
        'onlineUsers',
        'totalMembers',
        'maleMembers',
        'femaleMembers'
    ];

    elements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = '--';
        }
    });
}

// Initialize community statistics with periodic refresh
let statsRefreshInterval = null;

async function initCommunityStats(refreshIntervalSeconds = 60) {
    console.log('[CommunityStats] Initializing...');

    // Set loading state
    setLoadingState();

    // Load initial stats
    const stats = await fetchCommunityStats();
    updateStatsDisplay(stats);

    // Set up periodic refresh
    if (statsRefreshInterval) {
        clearInterval(statsRefreshInterval);
    }

    statsRefreshInterval = setInterval(async () => {
        console.log('[CommunityStats] Refreshing statistics...');
        const updatedStats = await fetchCommunityStats();
        updateStatsDisplay(updatedStats);
    }, refreshIntervalSeconds * 1000);

    console.log(`[CommunityStats] ✓ Initialized with ${refreshIntervalSeconds}s refresh`);

    return stats;
}

// Stop periodic refresh
function stopStatsRefresh() {
    if (statsRefreshInterval) {
        clearInterval(statsRefreshInterval);
        statsRefreshInterval = null;
        console.log('[CommunityStats] ✓ Refresh stopped');
    }
}

// Export functions
window.CommunityStatsHelper = {
    fetchCommunityStats,
    updateStatsDisplay,
    initCommunityStats,
    stopStatsRefresh,
    setLoadingState,
    setErrorState
};

console.log('[CommunityStats] ✓ Community stats helper loaded');
