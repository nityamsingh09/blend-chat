// Fixed Matching System for Bliend Chat
// Addresses: Supabase client references, foreign key ambiguity, session conflicts, online count

let currentSession = null;
let matchingSubscription = null;
let matchingPollingInterval = null;

// Get Supabase client safely
function getClient() {
    // Use the actual initialized client from supabase.js
    if (window.supabaseClient) {
        return window.supabaseClient;
    }
    if (window.SupabaseHelper && typeof window.SupabaseHelper.getSupabaseClient === 'function') {
        return window.SupabaseHelper.getSupabaseClient();
    }
    console.error('❌ Supabase client not found');
    return null;
}

// Initialize matching system - safe upsert to handle conflicts
async function initMatchingSystem(userId) {
    console.log('[Matching] Initializing system for user:', userId);
    
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        // Use upsert with onConflict to handle existing sessions
        // This prevents HTTP 409 conflicts on the user_id unique constraint
        const { data, error } = await client
            .from('active_sessions')
            .upsert({
                user_id: userId,
                is_searching: false,
                matched_with: null,
                session_state: 'idle',
                last_heartbeat: new Date().toISOString()
            }, {
                onConflict: 'user_id',  // Specify the unique constraint
                ignoreDuplicates: false  // Always update
            })
            .select()
            .single();
        
        if (error) {
            console.error('[Matching] Init error:', error);
            throw error;
        }
        
        console.log('[Matching] ✓ Session initialized:', data);
        currentSession = data;
        return { success: true, session: data };
    } catch (error) {
        console.error('[Matching] Init failed:', error);
        return { success: false, message: error.message };
    }
}

// Start searching for a match
async function startSearching(userId) {
    console.log('[Matching] Starting search for user:', userId);
    
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        // Check if user is already matched
        const { data: existingSession, error: sessionError } = await client
            .from('active_sessions')
            .select('matched_with, session_state')
            .eq('user_id', userId)
            .maybeSingle(); // Use maybeSingle - session might not exist yet
        
        if (sessionError) {
            console.error('[Matching] Session check error:', sessionError);
            throw sessionError;
        }
        
        if (existingSession && existingSession.matched_with) {
            console.log('[Matching] User already matched:', existingSession.matched_with);
            return {
                success: false,
                message: 'Already in an active match',
                currentMatch: existingSession.matched_with
            };
        }
        
        // Update session to searching state using upsert
        // CRITICAL: Select and verify the update was committed
        const { data: updatedSession, error: updateError } = await client
            .from('active_sessions')
            .upsert({
                user_id: userId,
                is_searching: true,
                session_state: 'searching',
                matched_with: null,  // Clear any stale match
                last_heartbeat: new Date().toISOString()
            }, {
                onConflict: 'user_id',
                ignoreDuplicates: false
            })
            .select()
            .single();
        
        if (updateError) {
            console.error('[Matching] Update error:', updateError);
            throw updateError;
        }
        
        // Verify the session is actually in searching state
        if (!updatedSession) {
            throw new Error('Failed to create/update session');
        }
        
        if (!updatedSession.is_searching || updatedSession.session_state !== 'searching') {
            console.error('[Matching] Session not in searching state after update:', updatedSession);
            throw new Error('Session update incomplete: is_searching=' + updatedSession.is_searching + ', state=' + updatedSession.session_state);
        }
        
        console.log('[Matching] ✓ User is now searching:', {
            is_searching: updatedSession.is_searching,
            session_state: updatedSession.session_state,
            matched_with: updatedSession.matched_with
        });
        
        // Double-check: re-read the session to ensure it's committed
        // This handles any potential race conditions with read replicas
        const { data: verifySession, error: verifyError } = await client
            .from('active_sessions')
            .select('is_searching, session_state, matched_with')
            .eq('user_id', userId)
            .single();
        
        if (verifyError) {
            console.error('[Matching] Verify error:', verifyError);
            throw verifyError;
        }
        
        if (!verifySession.is_searching || verifySession.session_state !== 'searching') {
            console.error('[Matching] Session verification failed:', verifySession);
            throw new Error('Session not ready: is_searching=' + verifySession.is_searching + ', state=' + verifySession.session_state);
        }
        
        console.log('[Matching] ✓ Session verified as searching');
        
        // Try to find a match immediately
        const match = await findMatch(userId);
        
        if (match) {
            console.log('[Matching] ✓ Immediate match found:', match.user_id);
            return { success: true, matched: true, matchedUser: match };
        }
        
        // If no immediate match, return success in searching state
        console.log('[Matching] No immediate match, waiting...');
        return { success: true, matched: false, searching: true };
    } catch (error) {
        console.error('[Matching] Start searching failed:', error);
        return { success: false, message: error.message };
    }
}

// Find a suitable match - with explicit foreign key to fix ambiguity
async function findMatch(userId) {
    console.log('[Matching] Looking for match for user:', userId);
    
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
        
        // Combine all blocked user IDs and add current user
        const allBlockedIds = [...new Set([...blockedIds, ...blockedByIds, userId])];
        
        console.log('[Matching] Excluded users (blocked + self):', allBlockedIds);
        
        // Build query to find available searching users
        let query = client
            .from('active_sessions')
            .select(`
                user_id,
                user:profiles!active_sessions_user_id_fkey (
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
            .gte('last_heartbeat', new Date(Date.now() - 120000).toISOString()) // Active in last 2 minutes
            .limit(10); // Get a few candidates
        
        // Only add NOT IN filter if there are users to exclude
        if (allBlockedIds.length > 0) {
            query = query.not('user_id', 'in', `(${allBlockedIds.join(',')})`);
        }
        
        const { data: searchingUsers, error } = await query;
        
        if (error) {
            console.error('[Matching] Find match error:', error);
            throw error;
        }
        
        console.log('[Matching] Found candidates:', searchingUsers?.length || 0);
        
        if (!searchingUsers || searchingUsers.length === 0) {
            console.log('[Matching] No available matches found');
            return null;
        }
        
        // Filter for valid users and pick first one
        for (const candidate of searchingUsers) {
            const profile = candidate.user;
            
            // Skip if profile is missing or invalid
            if (!profile) {
                console.log('[Matching] Skipping candidate: missing profile');
                continue;
            }
            
            // Skip if not eligible
            if (profile.account_status !== 'active' || !profile.is_profile_complete) {
                console.log(`[Matching] Skipping candidate ${profile.id}: not eligible (status=${profile.account_status}, complete=${profile.is_profile_complete})`);
                continue;
            }
            
            // Try to create the match atomically
            const matchResult = await createMatch(userId, candidate.user_id);
            
            if (!matchResult.success) {
                console.error('[Matching] Failed to create match with', candidate.user_id, ':', matchResult.message);
                continue; // Try next candidate
            }
            
            console.log('[Matching] ✓ Match created with:', candidate.user_id);
            return candidate;
        }
        
        console.log('[Matching] No eligible matches found');
        return null;
    } catch (error) {
        console.error('[Matching] Find match failed:', error);
        return null;
    }
}

// Create a match between two users - uses secure server-side RPC
async function createMatch(user1Id, user2Id) {
    console.log('[Matching] Creating match:', user1Id, '<->', user2Id);
    
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        // Log caller's session state before RPC call
        const { data: callerSession } = await client
            .from('active_sessions')
            .select('is_searching, session_state, matched_with')
            .eq('user_id', user1Id)
            .single();
        
        console.log('[Matching] Caller session before RPC:', callerSession);
        
        // Call secure RPC function to create the match
        // The RPC handles all authorization, validation, and atomic updates
        const { data, error } = await client
            .rpc('create_match', {
                candidate_user_id: user2Id
            })
            .single();
        
        console.log('[Matching] RPC response:', { data, error });
        
        if (error) {
            console.error('[Matching] RPC error details:', {
                message: error.message,
                details: error.details,
                hint: error.hint,
                code: error.code
            });
            throw error;
        }
        
        if (!data || !data.success) {
            const errorMsg = data?.error_message || 'Unknown error';
            console.error('[Matching] Match creation failed:', errorMsg);
            console.error('[Matching] Full RPC data:', data);
            return { success: false, message: errorMsg };
        }
        
        console.log('[Matching] ✓ Match created via RPC');
        console.log('[Matching] Room ID:', data.room_id);
        console.log('[Matching] Partner ID:', data.partner_id);
        
        return { 
            success: true, 
            roomId: data.room_id,
            partnerId: data.partner_id
        };
    } catch (error) {
        console.error('[Matching] Create match exception:', error);
        return { success: false, message: error.message };
    }
}

// Subscribe to realtime matching updates with polling fallback
function subscribeToMatching(userId, onMatchFound) {
    console.log('[Matching] Subscribing to updates for user:', userId);
    
    const client = getClient();
    if (!client) {
        console.error('[Matching] Cannot subscribe: client not initialized');
        return { subscription: null, pollingInterval: null };
    }
    
    // Track if match has been found to prevent duplicate calls
    let matchFoundCalled = false;
    
    const handleMatch = async (matchedWith) => {
        if (matchFoundCalled) {
            console.log('[Matching] Match already processed, skipping duplicate');
            return;
        }
        
        matchFoundCalled = true;
        console.log('[Matching] ✓ Match found with:', matchedWith);
        
        // Get matched user profile
        const { data: matchedProfile } = await client
            .from('profiles')
            .select('id, name, gender')
            .eq('id', matchedWith)
            .single();
        
        if (onMatchFound) {
            onMatchFound({
                user_id: matchedWith,
                profile: matchedProfile
            });
        }
    };
    
    // Clean up existing subscription
    if (matchingSubscription) {
        matchingSubscription.unsubscribe();
    }
    
    // Clean up existing polling
    if (matchingPollingInterval) {
        clearInterval(matchingPollingInterval);
    }
    
    // Subscribe to Realtime changes in active_sessions for the current user
    matchingSubscription = client
        .channel(`matching-${userId}`)
        .on(
            'postgres_changes',
            {
                event: 'UPDATE',
                schema: 'public',
                table: 'active_sessions',
                filter: `user_id=eq.${userId}`
            },
            async (payload) => {
                console.log('[Matching] 🔔 Realtime update received:', payload.new);
                
                const session = payload.new;
                
                // Check if matched
                if (session.matched_with && session.session_state === 'matched') {
                    await handleMatch(session.matched_with);
                }
            }
        )
        .subscribe((status) => {
            console.log('[Matching] Subscription status:', status);
        });
    
    // CRITICAL: Poll own session state as fallback
    // This ensures BOTH users detect their match even if Realtime is delayed
    matchingPollingInterval = setInterval(async () => {
        if (matchFoundCalled) {
            clearInterval(matchingPollingInterval);
            matchingPollingInterval = null;
            return;
        }
        
        console.log('[Matching] 🔄 Polling own session state...');
        
        const { data: session, error } = await client
            .from('active_sessions')
            .select('matched_with, session_state')
            .eq('user_id', userId)
            .maybeSingle();
        
        if (error) {
            console.error('[Matching] Polling error:', error);
            return;
        }
        
        if (session && session.matched_with && session.session_state === 'matched') {
            console.log('[Matching] 🎯 Match detected via polling!');
            clearInterval(matchingPollingInterval);
            matchingPollingInterval = null;
            await handleMatch(session.matched_with);
        }
    }, 1500); // Poll every 1.5 seconds
    
    return { subscription: matchingSubscription, pollingInterval: matchingPollingInterval };
}

// Stop searching
async function stopSearching(userId) {
    console.log('[Matching] Stopping search for user:', userId);
    
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        const { error } = await client
            .from('active_sessions')
            .upsert({
                user_id: userId,
                is_searching: false,
                session_state: 'idle',
                matched_with: null,
                last_heartbeat: new Date().toISOString()
            }, {
                onConflict: 'user_id',
                ignoreDuplicates: false
            });
        
        if (error) {
            console.error('[Matching] Stop error:', error);
            throw error;
        }
        
        // Clear polling interval
        if (matchingPollingInterval) {
            clearInterval(matchingPollingInterval);
            matchingPollingInterval = null;
            console.log('[Matching] ✓ Polling interval cleared');
        }
        
        // Unsubscribe from matching updates
        if (matchingSubscription) {
            const client = getClient();
            if (client) {
                await client.removeChannel(matchingSubscription);
            }
            matchingSubscription = null;
            console.log('[Matching] ✓ Realtime subscription cleared');
        }
        
        console.log('[Matching] ✓ Stopped searching');
        return { success: true };
    } catch (error) {
        console.error('[Matching] Stop failed:', error);
        return { success: false, message: error.message };
    }
}

// End current match/call
async function endMatch(userId) {
    console.log('[Matching] Ending match for user:', userId);
    
    try {
        const client = getClient();
        if (!client) {
            throw new Error('Supabase client not initialized');
        }
        
        // Get current session to find matched user
        const { data: session, error: sessionError } = await client
            .from('active_sessions')
            .select('matched_with')
            .eq('user_id', userId)
            .maybeSingle(); // Use maybeSingle - session might not exist
        
        if (sessionError) {
            console.error('[Matching] Error fetching session:', sessionError);
        }
        
        const matchedUserId = session?.matched_with;
        
        console.log('[Matching] Current match:', matchedUserId);
        
        // Update current user's session using upsert
        await client
            .from('active_sessions')
            .upsert({
                user_id: userId,
                is_searching: false,
                matched_with: null,
                session_state: 'idle',
                last_heartbeat: new Date().toISOString()
            }, {
                onConflict: 'user_id',
                ignoreDuplicates: false
            });
        
        // NOTE: Do NOT update matched user's session here
        // RLS prevents updating other users' sessions
        // The matched user's client will update their own session
        // Or the cleanup function will handle stale sessions
        
        // Clean up signaling messages
        await cleanupSignaling(userId, matchedUserId);
        
        console.log('[Matching] ✓ Match ended (own session only)');
        return { success: true };
    } catch (error) {
        console.error('[Matching] End match failed:', error);
        return { success: false, message: error.message };
    }
}

// Clean up signaling messages after call ends
async function cleanupSignaling(userId, matchedUserId) {
    try {
        const client = getClient();
        if (!client) return;
        
        console.log('[Matching] Cleaning up signaling messages');
        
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
        
        console.log('[Matching] ✓ Signaling cleaned up');
    } catch (error) {
        console.error('[Matching] Cleanup signaling failed:', error);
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
            .maybeSingle(); // Use maybeSingle - session might not exist
        
        if (error) {
            console.error('[Matching] Get session error:', error);
            throw error;
        }
        
        return { success: true, session: data };
    } catch (error) {
        console.error('[Matching] Get session failed:', error);
        return { success: false, session: null, message: error.message };
    }
}

// Get online users count - uses secure RPC
async function getOnlineUsersCount() {
    try {
        const client = getClient();
        if (!client) {
            console.warn('[Matching] Cannot get online count: client not initialized');
            return null;
        }
        
        // Call secure RPC function
        const { data, error } = await client
            .rpc('get_online_users_count');
        
        if (error) {
            console.error('[Matching] Count RPC error:', error);
            return null;
        }
        
        console.log('[Matching] Online users:', data);
        return data || 0;
    } catch (error) {
        console.error('[Matching] Get online count failed:', error);
        return null;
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
    cleanupSignaling,
    getOnlineUsersCount
};

console.log('[Matching] ✓ Fixed matching helper loaded');
