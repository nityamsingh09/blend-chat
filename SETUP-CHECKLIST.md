# Bliend Chat Setup Checklist

Use this checklist to ensure proper setup of your Bliend Chat platform.

## ☐ 1. Supabase Project Setup

### Create Project
- [ ] Created new Supabase project at https://supabase.com
- [ ] Project is active and accessible
- [ ] Noted project URL and API keys

### Database Schema
- [ ] Opened SQL Editor in Supabase Dashboard
- [ ] Copied and ran `supabase/schema.sql`
- [ ] Verified all tables created:
  - [ ] profiles
  - [ ] reports
  - [ ] blocks
  - [ ] bans
  - [ ] active_sessions
  - [ ] signaling
  - [ ] admin_roles
  - [ ] system_settings
- [ ] Verified all indexes created
- [ ] Verified all triggers created

### Row Level Security
- [ ] Copied and ran `supabase/policies.sql`
- [ ] Verified RLS enabled on all tables
- [ ] Tested policies with test user (optional but recommended)

## ☐ 2. Authentication Configuration

### Email Authentication
- [ ] Enabled Email provider in Authentication > Providers
- [ ] Configured Site URL in Authentication > URL Configuration
- [ ] Added redirect URLs:
  - [ ] `https://yourdomain.com/profile.html`
  - [ ] `https://yourdomain.com/reset-password.html`
  - [ ] `http://localhost:8000/**` (for local development)
- [ ] Customized email templates (optional):
  - [ ] Confirmation email
  - [ ] Reset password email
  - [ ] Magic link email

### Google OAuth (Optional)
- [ ] Created Google Cloud Console project
- [ ] Enabled Google+ API
- [ ] Created OAuth 2.0 credentials
- [ ] Added authorized redirect URI: `https://[PROJECT_REF].supabase.co/auth/v1/callback`
- [ ] Copied Client ID and Client Secret
- [ ] Enabled Google provider in Supabase
- [ ] Pasted Google credentials in Supabase
- [ ] Tested Google login

## ☐ 3. Application Configuration

### Update Credentials
- [ ] Opened `js/supabase.js`
- [ ] Replaced `YOUR_SUPABASE_URL` with actual project URL
- [ ] Replaced `YOUR_SUPABASE_ANON_KEY` with actual anon key
- [ ] Verified credentials are correct
- [ ] **NEVER committed service_role key to code**

### TURN Server Configuration
- [ ] Reviewed TURN server requirements in README.md
- [ ] Chosen TURN provider (Twilio/Xirsys/Self-hosted)
- [ ] Obtained TURN credentials
- [ ] Updated `ICE_SERVERS` in `js/supabase.js`
- [ ] Tested WebRTC connections across different networks

## ☐ 4. Admin Setup

### Create Admin User
- [ ] Created first user account via signup
- [ ] Noted the user ID from Supabase Dashboard > Authentication > Users
- [ ] Ran SQL to create admin:
  ```sql
  INSERT INTO admin_roles (user_id, role)
  VALUES ('your-user-id-here', 'super_admin');
  ```
- [ ] Verified admin access to `/admin/index.html`

## ☐ 5. Local Testing

### Set Up Local Server
- [ ] Chose local server method (Python/Node/PHP)
- [ ] Started local server on port 8000
- [ ] Accessed http://localhost:8000
- [ ] Website loads without errors

### Test Authentication
- [ ] Signed up with new email account
- [ ] Received verification email
- [ ] Clicked verification link
- [ ] Logged in successfully
- [ ] Logged out successfully
- [ ] Tested "Forgot Password" flow
- [ ] Tested Google OAuth (if enabled)

### Test Profile Setup
- [ ] Completed profile with name, gender, DOB
- [ ] Tested 18+ age validation (try under 18 - should reject)
- [ ] Camera permission requested
- [ ] Face verification attempted (or skipped)
- [ ] Profile marked as complete

### Test Video Matching
- [ ] Opened video chat page
- [ ] Camera and microphone permissions granted
- [ ] Local video displayed
- [ ] Entered searching state
- [ ] (Optional) Used second browser/device to test matching
- [ ] Verified WebRTC connection established
- [ ] Remote video displayed
- [ ] Audio transmitted both ways
- [ ] Tested controls:
  - [ ] Toggle microphone
  - [ ] Toggle camera
  - [ ] Next button
  - [ ] End call button

### Test Reporting System
- [ ] Opened report modal during call
- [ ] Selected report reason
- [ ] Added description
- [ ] Submitted report
- [ ] Verified report created in database
- [ ] Verified block created (if selected)
- [ ] Verified blocked user not matched again

### Test Auto-Suspension
- [ ] Created 3 test user accounts
- [ ] Had all 3 report the same user
- [ ] Verified target user suspended automatically
- [ ] Verified suspended user cannot access matching
- [ ] Checked ban record created in database

### Test Admin Dashboard
- [ ] Accessed `/admin/index.html`
- [ ] Verified admin access granted
- [ ] Viewed user statistics
- [ ] Viewed recent reports
- [ ] (Optional) Tested user management features

## ☐ 6. Browser Compatibility

Test on multiple browsers:
- [ ] Chrome/Edge (desktop)
- [ ] Firefox (desktop)
- [ ] Safari (desktop)
- [ ] Chrome (mobile)
- [ ] Safari (iOS)

Verify for each:
- [ ] Website loads
- [ ] Authentication works
- [ ] Camera/microphone accessible
- [ ] WebRTC video works
- [ ] UI renders correctly

## ☐ 7. Security Verification

### Database Security
- [ ] Verified RLS enabled on all tables
- [ ] Tested that users can't access other users' data
- [ ] Tested that non-admins can't access admin data
- [ ] Verified service_role key not in frontend code

### Authentication Security
- [ ] Email verification required before matching
- [ ] Passwords not stored in plain text (handled by Supabase)
- [ ] Session tokens secure
- [ ] OAuth properly configured

### Application Security
- [ ] No exposed API keys in frontend
- [ ] HTTPS configured (or planned for deployment)
- [ ] CORS properly configured in Supabase
- [ ] Input validation implemented

## ☐ 8. Performance Testing

### Database Performance
- [ ] Checked query performance in Supabase Dashboard
- [ ] Verified indexes working (check query plans)
- [ ] Tested with multiple concurrent users (if possible)

### WebRTC Performance
- [ ] Tested video quality (should be clear)
- [ ] Tested audio quality (should be clear)
- [ ] Tested on different network conditions
- [ ] Measured connection success rate

### Cleanup Performance
- [ ] Verified stale sessions cleaned up (wait 2+ minutes idle)
- [ ] Verified expired signaling messages deleted
- [ ] Checked for memory leaks (long session test)

## ☐ 9. Documentation Review

- [ ] Read README.md completely
- [ ] Reviewed DEPLOYMENT.md for production deployment
- [ ] Understood WebRTC limitations and TURN requirements
- [ ] Reviewed all TODO items and known limitations
- [ ] Documented any customizations made

## ☐ 10. Pre-Production Checklist

Before going live:
- [ ] All above items completed
- [ ] HTTPS configured
- [ ] TURN servers configured and tested
- [ ] Custom domain configured (if using)
- [ ] Email templates customized with branding
- [ ] Terms of Service page created
- [ ] Privacy Policy page created
- [ ] Community Guidelines page created
- [ ] Contact/Support page created
- [ ] Monitoring set up (errors, usage, performance)
- [ ] Backup procedures documented
- [ ] Moderation team ready
- [ ] Legal review completed (if required)
- [ ] Load testing completed (if expecting high traffic)

## ☐ 11. Post-Launch Monitoring

First 24 hours:
- [ ] Monitor error logs frequently
- [ ] Check WebRTC connection success rate
- [ ] Review first user reports
- [ ] Verify emails being sent
- [ ] Monitor Supabase usage/quotas
- [ ] Check for performance issues

First week:
- [ ] Daily monitoring of key metrics
- [ ] Address any reported bugs immediately
- [ ] Review user feedback
- [ ] Adjust system settings as needed
- [ ] Fine-tune report thresholds if needed

## Notes

Use this space to track issues or customizations:

```
Issue/Customization Log:
- 
- 
- 
```

## Support Resources

- Supabase Docs: https://supabase.com/docs
- WebRTC Docs: https://webrtc.org/
- Project README: README.md
- Deployment Guide: DEPLOYMENT.md

---

**Status**: 
- Started: __________
- Completed: __________
- Deployed: __________
