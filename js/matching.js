// Matching system for Bliend Chat

let currentSession = null;
let matchingSubscription = null;

// Get Supabase client safely
function getClient() {
    if (window.supabaseClient) {
        return window.supabaseClient;
    }
    if (window.SupabaseHelper && typeof window.SupabaseHelper.getSupabaseClient === 'function') {
        return window.SupabaseHelper.getSupabaseClient();
    }
    console.error('❌ Supabase client not found in matching.js');
    return null;
}

// Initialize matching system
async function initMatchingSystem(userId) {
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        // Create or update user session
        const { data, error } = await client
            .from('active_sessions')
            .upsert({
                user_id: userId,
                is_searching: false,
                matched_with: null,
                session_state: 'idle',
                last_heartbeat: new Date().toISOString()
            })
            .select()
            .single();
        
        if (error) throw error;
        
        currentSession = data;
        return { success: true, session: data };
    } catch (error) {
        console.error('Init matching error:', error);
        return { success: false, message: error.message };
    }
}

// Start searching for a match
async function startSearching(userId) {
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        // Update session to searching state
        const { error } = await client
            .from('active_sessions')
            .update({
                is_searching: true,
                session_state: 'searching',
                last_heartbeat: new Date().toISOString()
            })
            .eq('user_id', userId);
        
        if (error) throw error;
        
        // Try to find a match immediately
        const match = await findMatch(userId);
        
        if (match) {
            return { success: true, matched: true, matchedUser: match };
        }
        
        // If no immediate match, subscribe to new searching users
        subscribeToMatching(userId);
        
        return { success: true, matched: false, searching: true };
    } catch (error) {
        console.error('Start searching error:', error);
        return { success: false, message: error.message };
    }
}

// Find a suitable match
async function findMatch(userId) {
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        // Get current user's blocks
        const { data: blocks } = await client
            .from('blocks')
            .select('blocked_user_id')
            .eq('blocker_id', userId);
        
        const blockedIds = blocks ? blocks.map(b => b.blocked_user_id) : [];
        
        // Also get users who blocked current user
        const { data: blockedBy } = await client
            .from('blocks')
            .select('blocker_id')
            .eq('blocked_user_id', userId);
        
        const blockedByIds = blockedBy ? blockedBy.map(b => b.blocker_id) : [];
        
        // Combine all blocked user IDs
        const allBlockedIds = [...blockedIds, ...blockedByIds, userId];
        
        // Find available searching users
        const { data: searchingUsers, error } = await client
            .from('active_sessions')
            .select(`
                user_id,
                profiles (
                    id,
                    name,
                    gender,
                    account_status,
                    is_profile_complete
                )
            `)
            .eq('is_searching', true)
            .eq('session_state', 'searching')
            .is('matched_with', null)
            .not('user_id', 'in', `(${allBlockedIds.join(',')})`)
            .gte('last_heartbeat', new Date(Date.now() - 120000).toISOString()) // Active in last 2 minutes
            .limit(1);
        
        if (error) throw error;
        
        if (searchingUsers && searchingUsers.length > 0) {
            const matchedUser = searchingUsers[0];
            
            // Verify user can match (not banned, etc.)
            const profile = matchedUser.profiles;
            if (!profile || profile.account_status !== 'active' || !profile.is_profile_complete) {
                return null;
            }
            
            // Create the match - both users matched with each other
            await createMatch(userId, matchedUser.user_id);
            
            return matchedUser;
        }
        
        return null;
    } catch (error) {
        console.error('Find match error:', error);
        return null;
    }
}

// Create a match between two users
async function createMatch(user1Id, user2Id) {
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        // Update both users' sessions
        await client
            .from('active_sessions')
            .update({
                is_searching: false,
                matched_with: user2Id,
                session_state: 'matched',
                last_heartbeat: new Date().toISOString()
            })
            .eq('user_id', user1Id);
        
        await client
            .from('active_sessions')
            .update({
                is_searching: false,
                matched_with: user1Id,
                session_state: 'matched',
                last_heartbeat: new Date().toISOString()
            })
            .eq('user_id', user2Id);
        
        return { success: true };
    } catch (error) {
        console.error('Create match error:', error);
        return { success: false, message: error.message };
    }
}

// Subscribe to realtime matching updates
function subscribeToMatching(userId, onMatchFound) {
    const client = getClient();
    if (!client) {
        console.error('Cannot subscribe to matching: Supabase client not initialized');
        return;
    }
    
    // Clean up existing subscription
    if (matchingSubscription) {
        matchingSubscription.unsubscribe();
    }
    
    // Subscribe to changes in active_sessions for the current user
    matchingSubscription = client
        .channel('matching')
        .on(
            'postgres_changes',
            {
                event: 'UPDATE',
                schema: 'public',
                table: 'active_sessions',
                filter: `user_id=eq.${userId}`
            },
            async (payload) => {
                console.log('Session updated:', payload);
                
                const session = payload.new;
                
                // Check if matched
                if (session.matched_with && session.session_state === 'matched') {
                    // Get matched user profile
                    const { data: matchedProfile } = await client
                        .from('profiles')
                        .select('id, name, gender')
                        .eq('id', session.matched_with)
                        .single();
                    
                    if (onMatchFound) {
                        onMatchFound({
                            user_id: session.matched_with,
                            profile: matchedProfile
                        });
                    }
                }
            }
        )
        .subscribe();
}

// Stop searching
async function stopSearching(userId) {
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        const { error } = await client
            .from('active_sessions')
            .update({
                is_searching: false,
                session_state: 'idle',
                last_heartbeat: new Date().toISOString()
            })
            .eq('user_id', userId);
        
        if (error) throw error;
        
        // Unsubscribe from matching updates
        if (matchingSubscription) {
            matchingSubscription.unsubscribe();
            matchingSubscription = null;
        }
        
        return { success: true };
    } catch (error) {
        console.error('Stop searching error:', error);
        return { success: false, message: error.message };
    }
}

// End current match/call
async function endMatch(userId) {
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        // Get current session to find matched user
        const { data: session } = await client
            .from('active_sessions')
            .select('matched_with')
            .eq('user_id', userId)
            .single();
        
        const matchedUserId = session?.matched_with;
        
        // Update current user's session
        await client
            .from('active_sessions')
            .update({
                is_searching: false,
                matched_with: null,
                session_state: 'idle',
                last_heartbeat: new Date().toISOString()
            })
            .eq('user_id', userId);
        
        // Update matched user's session if exists
        if (matchedUserId) {
            await client
                .from('active_sessions')
                .update({
                    is_searching: false,
                    matched_with: null,
                    session_state: 'idle',
                    last_heartbeat: new Date().toISOString()
                })
                .eq('user_id', matchedUserId);
        }
        
        // Clean up signaling messages
        await cleanupSignaling(userId, matchedUserId);
        
        return { success: true };
    } catch (error) {
        console.error('End match error:', error);
        return { success: false, message: error.message };
    }
}

// Clean up signaling messages after call ends
async function cleanupSignaling(userId, matchedUserId) {
    try {
        const client = getClient();
        if (!client) return;
        
        if (matchedUserId) {
            await client
                .from('signaling')
                .delete()
                .or(`sender_id.eq.${userId},receiver_id.eq.${userId},sender_id.eq.${matchedUserId},receiver_id.eq.${matchedUserId}`);
        } else {
            await client
                .from('signaling')
                .delete()
                .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`);
        }
    } catch (error) {
        console.error('Cleanup signaling error:', error);
    }
}

// Get current active session
async function getCurrentSession(userId) {
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        const { data, error } = await client
            .from('active_sessions')
            .select('*')
            .eq('user_id', userId)
            .single();
        
        if (error) throw error;
        
        return { success: true, session: data };
    } catch (error) {
        console.error('Get session error:', error);
        return { success: false, message: error.message };
    }
}

// Export functions
window.MatchingHelper = {
    initMatchingSystem,
    startSearching,
    stopSearching,
    findMatch,
    createMatch,
    subscribeToMatching,
    endMatch,
    getCurrentSession,
    cleanupSignaling
};
