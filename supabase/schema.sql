-- Bliend Chat Database Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    gender TEXT CHECK (gender IN ('male', 'female')),
    date_of_birth DATE NOT NULL,
    is_profile_complete BOOLEAN DEFAULT false,
    account_status TEXT DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'banned')),
    suspension_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT age_check CHECK (date_of_birth <= CURRENT_DATE - INTERVAL '18 years')
);

-- Reports table
CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reporter_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    reported_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (reason IN ('fake_profile', 'inappropriate_behavior', 'harassment', 'nudity', 'spam', 'other')),
    description TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(reporter_id, reported_user_id)
);

-- Blocks table
CREATE TABLE IF NOT EXISTS blocks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    blocker_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    blocked_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(blocker_id, blocked_user_id)
);

-- Bans table
CREATE TABLE IF NOT EXISTS bans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'expired', 'appealed', 'lifted')),
    ban_type TEXT DEFAULT 'temporary' CHECK (ban_type IN ('temporary', 'permanent')),
    expires_at TIMESTAMPTZ,
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Active sessions (temporary matching state)
CREATE TABLE IF NOT EXISTS active_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    is_searching BOOLEAN DEFAULT false,
    matched_with UUID REFERENCES profiles(id) ON DELETE SET NULL,
    session_state TEXT DEFAULT 'idle' CHECK (session_state IN ('idle', 'searching', 'matched', 'in_call')),
    last_heartbeat TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- WebRTC signaling table (temporary)
CREATE TABLE IF NOT EXISTS signaling (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sender_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    signal_type TEXT NOT NULL CHECK (signal_type IN ('offer', 'answer', 'ice_candidate')),
    signal_data JSONB NOT NULL,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '5 minutes'
);

-- Admin roles table
CREATE TABLE IF NOT EXISTS admin_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- System settings table
CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default system settings
INSERT INTO system_settings (key, value) VALUES
    ('report_threshold', '3'),
    ('suspension_duration_hours', '24'),
    ('maintenance_mode', 'false')
ON CONFLICT (key) DO NOTHING;

-- Create indexes
CREATE INDEX idx_profiles_account_status ON profiles(account_status);
CREATE INDEX idx_profiles_created_at ON profiles(created_at DESC);
CREATE INDEX idx_reports_reported_user ON reports(reported_user_id);
CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_reports_created_at ON reports(created_at DESC);
CREATE INDEX idx_blocks_blocker ON blocks(blocker_id);
CREATE INDEX idx_blocks_blocked ON blocks(blocked_user_id);
CREATE INDEX idx_bans_user_status ON bans(user_id, status);
CREATE INDEX idx_active_sessions_searching ON active_sessions(is_searching) WHERE is_searching = true;
CREATE INDEX idx_active_sessions_heartbeat ON active_sessions(last_heartbeat);
CREATE INDEX idx_signaling_receiver ON signaling(receiver_id, is_read);
CREATE INDEX idx_signaling_expires ON signaling(expires_at);

-- Function to automatically create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, name, gender, date_of_birth, is_profile_complete)
    VALUES (NEW.id, '', '', CURRENT_DATE, false);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to clean up expired signaling messages
CREATE OR REPLACE FUNCTION clean_expired_signaling()
RETURNS void AS $$
BEGIN
    DELETE FROM signaling WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to clean up stale sessions (no heartbeat in 2 minutes)
CREATE OR REPLACE FUNCTION clean_stale_sessions()
RETURNS void AS $$
BEGIN
    UPDATE active_sessions
    SET is_searching = false,
        matched_with = NULL,
        session_state = 'idle'
    WHERE last_heartbeat < NOW() - INTERVAL '2 minutes';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check and auto-suspend users based on report threshold
CREATE OR REPLACE FUNCTION check_report_threshold()
RETURNS TRIGGER AS $$
DECLARE
    report_count INTEGER;
    threshold INTEGER;
BEGIN
    -- Get current threshold
    SELECT (value::text)::integer INTO threshold
    FROM system_settings
    WHERE key = 'report_threshold';
    
    -- Count distinct reporters for this user
    SELECT COUNT(DISTINCT reporter_id) INTO report_count
    FROM reports
    WHERE reported_user_id = NEW.reported_user_id
    AND status = 'pending';
    
    -- Auto-suspend if threshold reached
    IF report_count >= threshold THEN
        UPDATE profiles
        SET account_status = 'suspended',
            suspension_count = suspension_count + 1
        WHERE id = NEW.reported_user_id
        AND account_status = 'active';
        
        -- Create ban record
        INSERT INTO bans (user_id, reason, ban_type, expires_at)
        VALUES (
            NEW.reported_user_id,
            'Automatic suspension: ' || report_count || ' reports received',
            'temporary',
            NOW() + INTERVAL '24 hours'
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to check report threshold
DROP TRIGGER IF EXISTS on_report_created ON reports;
CREATE TRIGGER on_report_created
    AFTER INSERT ON reports
    FOR EACH ROW EXECUTE FUNCTION check_report_threshold();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_bans_updated_at ON bans;
CREATE TRIGGER update_bans_updated_at
    BEFORE UPDATE ON bans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
