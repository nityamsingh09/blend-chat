// Bliend Chat - Debug Console Commands
// Paste these into your browser console for debugging and cleanup

// === USER INFORMATION ===

// Get current user ID
async function getCurrentUserId() {
    const { data: { user } } = await window.supabaseClient.auth.getUser();
    console.log('Current User ID:', user?.id);
    return user?.id;
}

// Get user profile
async function getMyProfile() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const { data, error } = await window.supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
    
    console.log('Profile:', data);
    return data;
}

// === ACTIVE SESSION ===

// Get my active session
async function getMySession() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const { data, error } = await window.supabaseClient
        .from('active_sessions')
        .select('*')
        .eq('user_id', userId)
        .single();
    
    console.log('Active Session:', data);
    if (error) console.error('Error:', error);
    return data;
}

// Get all searching users
async function getSearchingUsers() {
    const { data, error } = await window.supabaseClient
        .from('active_sessions')
        .select(`
            *,
            user:profiles!active_sessions_user_id_fkey (
                id,
                name,
                gender,
                account_status
            )
        `)
        .eq('is_searching', true);
    
    console.log('Searching Users:', data);
    return data;
}

// Get all online users (with recent heartbeat)
async function getOnlineUsers() {
    const twoMinutesAgo = new Date(Date.now() - 120000).toISOString();
    
    const { data, error } = await window.supabaseClient
        .from('active_sessions')
        .select(`
            *,
            user:profiles!active_sessions_user_id_fkey (
                id,
                name,
                gender
            )
        `)
        .gte('last_heartbeat', twoMinutesAgo);
    
    console.log('Online Users:', data);
    return data;
}

// === BLOCKS ===

// List all my blocks
async function getMyBlocks() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const { data, error } = await window.supabaseClient
        .from('blocks')
        .select(`
            *,
            blocked_user:profiles!blocks_blocked_user_id_fkey (
                id,
                name,
                gender
            )
        `)
        .eq('blocker_id', userId);
    
    console.log('I have blocked:', data);
    return data;
}

// List who blocked me
async function getWhoBlockedMe() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const { data, error } = await window.supabaseClient
        .from('blocks')
        .select(`
            *,
            blocker:profiles!blocks_blocker_id_fkey (
                id,
                name,
                gender
            )
        `)
        .eq('blocked_user_id', userId);
    
    console.log('I am blocked by:', data);
    return data;
}

// Clear ALL my blocks (useful for testing)
async function clearMyBlocks() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const confirm = window.confirm('Delete ALL blocks you created? This cannot be undone.');
    if (!confirm) return;
    
    const { data, error } = await window.supabaseClient
        .from('blocks')
        .delete()
        .eq('blocker_id', userId);
    
    console.log('✓ Cleared all blocks');
    return data;
}

// Clear blocks between me and a specific user (both directions)
async function clearBlocksWith(otherUserId) {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    if (!otherUserId) {
        console.error('Please provide otherUserId');
        return;
    }
    
    console.log(`Clearing blocks between ${userId} and ${otherUserId}`);
    
    // Delete both directions
    const { error } = await window.supabaseClient
        .from('blocks')
        .delete()
        .or(`and(blocker_id.eq.${userId},blocked_user_id.eq.${otherUserId}),and(blocker_id.eq.${otherUserId},blocked_user_id.eq.${userId})`);
    
    if (error) {
        console.error('Error:', error);
    } else {
        console.log('✓ Cleared blocks in both directions');
    }
}

// === SIGNALING ===

// Get all signaling messages for me
async function getMySignals() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const { data, error } = await window.supabaseClient
        .from('signaling')
        .select('*')
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false });
    
    console.log('Signaling Messages:', data);
    return data;
}

// Clear all signaling messages (cleanup)
async function clearAllSignals() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const { error } = await window.supabaseClient
        .from('signaling')
        .delete()
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`);
    
    console.log('✓ Cleared all signaling messages');
}

// === SESSION CLEANUP ===

// Reset my session to idle
async function resetMySession() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const { data, error } = await window.supabaseClient
        .from('active_sessions')
        .update({
            is_searching: false,
            matched_with: null,
            session_state: 'idle',
            last_heartbeat: new Date().toISOString()
        })
        .eq('user_id', userId)
        .select()
        .single();
    
    console.log('✓ Session reset to idle:', data);
    return data;
}

// Delete my session entirely
async function deleteMySession() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const confirm = window.confirm('Delete your active session? You will need to refresh the page.');
    if (!confirm) return;
    
    const { error } = await window.supabaseClient
        .from('active_sessions')
        .delete()
        .eq('user_id', userId);
    
    console.log('✓ Session deleted');
}

// === COMPLETE CLEANUP (for starting fresh) ===

async function fullCleanup() {
    const userId = await getCurrentUserId();
    if (!userId) return;
    
    const confirm = window.confirm('Perform full cleanup? This will:\n- Reset your session\n- Clear all signaling\n- Clear all blocks you created\n\nContinue?');
    if (!confirm) return;
    
    console.log('Starting full cleanup...');
    
    // Reset session
    await window.supabaseClient
        .from('active_sessions')
        .update({
            is_searching: false,
            matched_with: null,
            session_state: 'idle',
            last_heartbeat: new Date().toISOString()
        })
        .eq('user_id', userId);
    
    console.log('✓ Session reset');
    
    // Clear signaling
    await window.supabaseClient
        .from('signaling')
        .delete()
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`);
    
    console.log('✓ Signaling cleared');
    
    // Clear blocks (optional - commented out for safety)
    // await window.supabaseClient
    //     .from('blocks')
    //     .delete()
    //     .eq('blocker_id', userId);
    // console.log('✓ Blocks cleared');
    
    console.log('✅ Full cleanup complete - refresh the page');
}

// === QUICK REFERENCE ===
console.log(`
╔═══════════════════════════════════════════════════════════════╗
║          BLIEND CHAT - DEBUG CONSOLE COMMANDS                 ║
╚═══════════════════════════════════════════════════════════════╝

User Info:
  getCurrentUserId()     - Get your user ID
  getMyProfile()         - Get your profile

Sessions:
  getMySession()         - View your active session
  getSearchingUsers()    - See who is searching
  getOnlineUsers()       - See who is online
  resetMySession()       - Reset to idle state
  deleteMySession()      - Delete session (requires refresh)

Blocks:
  getMyBlocks()          - Users you blocked
  getWhoBlockedMe()      - Users who blocked you
  clearMyBlocks()        - Delete all your blocks
  clearBlocksWith(id)    - Clear blocks with specific user

Signaling:
  getMySignals()         - View signaling messages
  clearAllSignals()      - Delete all signals

Cleanup:
  fullCleanup()          - Reset session + clear signals

Example usage:
  > await getMySession()
  > await clearBlocksWith('uuid-of-other-user')
  > await fullCleanup()
`);

// Export functions to window
window.DebugCommands = {
    getCurrentUserId,
    getMyProfile,
    getMySession,
    getSearchingUsers,
    getOnlineUsers,
    getMyBlocks,
    getWhoBlockedMe,
    clearMyBlocks,
    clearBlocksWith,
    getMySignals,
    clearAllSignals,
    resetMySession,
    deleteMySession,
    fullCleanup
};
