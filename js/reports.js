// Reporting and blocking system for Bliend Chat

// Submit a report
async function submitReport(reportedUserId, reason, description = '') {
    try {
        const user = await SupabaseHelper.getCurrentUser();
        if (!user) {
            throw new Error('Not authenticated');
        }
        
        // Cannot report yourself
        if (user.id === reportedUserId) {
            return {
                success: false,
                message: 'You cannot report yourself'
            };
        }
        
        // Check if already reported this user
        const { data: existing } = await window.supabaseClient
            .from('reports')
            .select('id')
            .eq('reporter_id', user.id)
            .eq('reported_user_id', reportedUserId)
            .single();
        
        if (existing) {
            return {
                success: false,
                message: 'You have already reported this user'
            };
        }
        
        // Create report
        const { data, error } = await window.supabaseClient
            .from('reports')
            .insert({
                reporter_id: user.id,
                reported_user_id: reportedUserId,
                reason: reason,
                description: description,
                status: 'pending'
            })
            .select()
            .single();
        
        if (error) throw error;
        
        return {
            success: true,
            message: 'Report submitted successfully. Thank you for helping keep Bliend Chat safe.',
            data: data
        };
    } catch (error) {
        console.error('Submit report error:', error);
        return {
            success: false,
            message: error.message || 'Failed to submit report'
        };
    }
}

// Block a user
async function blockUser(blockedUserId) {
    try {
        const user = await SupabaseHelper.getCurrentUser();
        if (!user) {
            throw new Error('Not authenticated');
        }
        
        // Cannot block yourself
        if (user.id === blockedUserId) {
            return {
                success: false,
                message: 'You cannot block yourself'
            };
        }
        
        // Check if already blocked
        const { data: existing } = await window.supabaseClient
            .from('blocks')
            .select('id')
            .eq('blocker_id', user.id)
            .eq('blocked_user_id', blockedUserId)
            .single();
        
        if (existing) {
            return {
                success: false,
                message: 'User is already blocked'
            };
        }
        
        // Create block
        const { data, error } = await window.supabaseClient
            .from('blocks')
            .insert({
                blocker_id: user.id,
                blocked_user_id: blockedUserId
            })
            .select()
            .single();
        
        if (error) throw error;
        
        return {
            success: true,
            message: 'User blocked successfully. You will not be matched with them again.',
            data: data
        };
    } catch (error) {
        console.error('Block user error:', error);
        return {
            success: false,
            message: error.message || 'Failed to block user'
        };
    }
}

// Unblock a user
async function unblockUser(blockedUserId) {
    try {
        const user = await SupabaseHelper.getCurrentUser();
        if (!user) {
            throw new Error('Not authenticated');
        }
        
        const { error } = await window.supabaseClient
            .from('blocks')
            .delete()
            .eq('blocker_id', user.id)
            .eq('blocked_user_id', blockedUserId);
        
        if (error) throw error;
        
        return {
            success: true,
            message: 'User unblocked successfully'
        };
    } catch (error) {
        console.error('Unblock user error:', error);
        return {
            success: false,
            message: error.message || 'Failed to unblock user'
        };
    }
}

// Get list of blocked users
async function getBlockedUsers() {
    try {
        const user = await SupabaseHelper.getCurrentUser();
        if (!user) {
            throw new Error('Not authenticated');
        }
        
        const { data, error } = await window.supabaseClient
            .from('blocks')
            .select(`
                id,
                blocked_user_id,
                created_at,
                profiles:blocked_user_id (
                    id,
                    name,
                    gender
                )
            `)
            .eq('blocker_id', user.id)
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        return {
            success: true,
            data: data
        };
    } catch (error) {
        console.error('Get blocked users error:', error);
        return {
            success: false,
            message: error.message
        };
    }
}

// Get user's submitted reports
async function getUserReports() {
    try {
        const user = await SupabaseHelper.getCurrentUser();
        if (!user) {
            throw new Error('Not authenticated');
        }
        
        const { data, error } = await window.supabaseClient
            .from('reports')
            .select(`
                id,
                reported_user_id,
                reason,
                description,
                status,
                created_at,
                profiles:reported_user_id (
                    id,
                    name
                )
            `)
            .eq('reporter_id', user.id)
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        return {
            success: true,
            data: data
        };
    } catch (error) {
        console.error('Get user reports error:', error);
        return {
            success: false,
            message: error.message
        };
    }
}

// Check if user has active ban
async function checkUserBan(userId) {
    try {
        const { data, error } = await window.supabaseClient
            .from('bans')
            .select('*')
            .eq('user_id', userId)
            .eq('status', 'active')
            .or('expires_at.is.null,expires_at.gt.' + new Date().toISOString())
            .maybeSingle(); // Use maybeSingle() - zero results is valid (not banned)
        
        if (error) {
            console.error('[Bans] Check ban query error:', error);
            throw error;
        }
        
        return {
            success: true,
            isBanned: !!data,
            ban: data || null
        };
    } catch (error) {
        console.error('[Bans] Check ban failed:', error);
        return {
            success: false,
            isBanned: false, // Default to not banned on error
            message: error.message
        };
    }
}

// Get active ban details
async function getActiveBan() {
    try {
        const user = await SupabaseHelper.getCurrentUser();
        if (!user) {
            return { success: false, isBanned: false };
        }
        
        return await checkUserBan(user.id);
    } catch (error) {
        console.error('Get active ban error:', error);
        return {
            success: false,
            message: error.message
        };
    }
}

// Report reason display names
const REPORT_REASONS = {
    'fake_profile': 'Fake Profile',
    'inappropriate_behavior': 'Inappropriate Behavior',
    'harassment': 'Harassment',
    'nudity': 'Nudity or Sexual Content',
    'spam': 'Spam',
    'other': 'Other'
};

// Get report reason display name
function getReportReasonText(reason) {
    return REPORT_REASONS[reason] || reason;
}

// Combined report and block action
async function reportAndBlock(reportedUserId, reason, description = '') {
    try {
        // Submit report
        const reportResult = await submitReport(reportedUserId, reason, description);
        
        // Block user
        const blockResult = await blockUser(reportedUserId);
        
        return {
            success: reportResult.success || blockResult.success,
            reportSuccess: reportResult.success,
            blockSuccess: blockResult.success,
            message: 'User reported and blocked successfully'
        };
    } catch (error) {
        console.error('Report and block error:', error);
        return {
            success: false,
            message: error.message || 'Failed to report and block user'
        };
    }
}

// Export functions
window.ReportHelper = {
    submitReport,
    blockUser,
    unblockUser,
    getBlockedUsers,
    getUserReports,
    checkUserBan,
    getActiveBan,
    reportAndBlock,
    getReportReasonText,
    REPORT_REASONS
};
