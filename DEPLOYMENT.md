# Deployment Guide - Bliend Chat

This guide covers deploying Bliend Chat to production.

## Pre-Deployment Checklist

Before deploying to production:

- [ ] Supabase project created and configured
- [ ] Database schema and RLS policies deployed
- [ ] Google OAuth configured (if using)
- [ ] Email templates customized
- [ ] Admin user created
- [ ] All credentials updated in code
- [ ] HTTPS domain ready
- [ ] TURN servers configured (required)

## Deployment Options

### Option 1: Cloudflare Pages (Recommended)

Cloudflare Pages offers free hosting with automatic HTTPS and global CDN.

1. **Push code to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/yourusername/bliend-chat.git
   git push -u origin main
   ```

2. **Connect to Cloudflare Pages**:
   - Log in to [Cloudflare Dashboard](https://dash.cloudflare.com)
   - Go to Pages > Create a project
   - Connect your GitHub repository
   - Build settings:
     - Framework preset: None
     - Build command: (leave empty)
     - Build output directory: `/`
   - Deploy

3. **Configure environment variables** (not needed for static files):
   - Update `SUPABASE_URL` and `SUPABASE_ANON_KEY` directly in `js/supabase.js` before deployment
   - Or use Cloudflare Workers to inject them securely

4. **Configure custom domain** (optional):
   - Add your domain in Cloudflare Pages settings
   - Update redirect URL in Supabase Auth settings

### Option 2: Netlify

Similar to Cloudflare Pages, with free tier and automatic HTTPS.

1. **Deploy to Netlify**:
   ```bash
   npm install -g netlify-cli
   netlify deploy --prod
   ```

2. **Or use Netlify Git integration**:
   - Connect your repository
   - Netlify will auto-deploy on push

### Option 3: Vercel

Great for static sites with automatic HTTPS.

1. **Deploy to Vercel**:
   ```bash
   npm install -g vercel
   vercel --prod
   ```

### Option 4: Traditional Web Hosting

Upload all files via FTP/SFTP to your web host.

Requirements:
- HTTPS (required for camera/microphone access)
- Support for SPA routing (or use hash routing)

## Post-Deployment Steps

### 1. Update Supabase Settings

In Supabase Dashboard > Authentication > URL Configuration:
- Set Site URL: `https://yourdomain.com`
- Add Redirect URLs:
  - `https://yourdomain.com/profile.html`
  - `https://yourdomain.com/reset-password.html`
  - `https://yourdomain.com/**` (wildcard for OAuth)

### 2. Configure TURN Servers (CRITICAL)

STUN servers alone are not sufficient for production. You MUST configure TURN servers.

#### Option A: Twilio TURN Service

1. Sign up at [Twilio](https://www.twilio.com)
2. Navigate to Network Traversal Service
3. Get your credentials
4. Update `js/supabase.js`:
   ```javascript
   const ICE_SERVERS = {
       iceServers: [
           { urls: 'stun:stun.l.google.com:19302' },
           {
               urls: 'turn:global.turn.twilio.com:3478?transport=tcp',
               username: 'your-twilio-username',
               credential: 'your-twilio-credential'
           }
       ]
   };
   ```

#### Option B: Xirsys

1. Sign up at [Xirsys](https://xirsys.com)
2. Create a channel
3. Get ICE servers from API or dashboard
4. Update configuration

#### Option C: Self-Hosted Coturn

For full control and no per-usage costs:

1. Set up a Coturn server on your VPS
2. Configure with SSL certificate
3. Update ICE servers configuration

**Cost estimates**:
- Twilio: Pay-as-you-go, ~$0.0005 per minute
- Xirsys: Free tier available, paid plans from $10/month
- Self-hosted: VPS cost only (~$5-20/month)

### 3. Set Up Monitoring

#### Supabase Monitoring
- Monitor database usage
- Check Auth usage
- Monitor Realtime connections
- Set up alerts for quota limits

#### Application Monitoring
Consider integrating:
- Sentry for error tracking
- Google Analytics for usage
- Custom logging for WebRTC connection success rates

### 4. Performance Optimization

1. **Enable Caching**:
   - Configure CDN caching for static assets
   - Set appropriate cache headers

2. **Optimize Assets**:
   - Minify CSS/JavaScript (optional, already minimal)
   - Optimize images if you add any
   - Use WebP format for images

3. **Database Optimization**:
   - Monitor slow queries in Supabase
   - Add indexes as needed (already included)
   - Set up automated cleanup of old signaling data

### 5. Security Hardening

1. **Content Security Policy**:
   Add CSP headers to prevent XSS:
   ```html
   <meta http-equiv="Content-Security-Policy" 
         content="default-src 'self'; 
                  script-src 'self' https://cdn.jsdelivr.net; 
                  connect-src 'self' https://*.supabase.co wss://*.supabase.co;
                  media-src 'self' blob:;">
   ```

2. **Rate Limiting**:
   - Configure rate limiting in Supabase
   - Add Cloudflare rate limiting rules
   - Implement IP-based rate limiting for reports

3. **CORS Configuration**:
   - Restrict to your domain only
   - Configure in Supabase Dashboard

### 6. Legal Requirements

1. **Terms of Service**: Create comprehensive ToS
2. **Privacy Policy**: Detail data collection and usage
3. **Community Guidelines**: Clear rules for user behavior
4. **Age Verification**: Prominent 18+ requirement
5. **GDPR Compliance** (if serving EU users):
   - Cookie consent
   - Data export capability
   - Right to deletion
   - Privacy by design

### 7. Moderation Setup

1. **Hire Moderators**:
   - Review reported content
   - Handle appeals
   - Monitor for abuse

2. **Moderation Tools**:
   - Admin dashboard (included)
   - Report review workflow
   - User ban management

3. **Automated Moderation**:
   - Auto-suspension system (included)
   - Consider ML-based content filtering

## Scaling Considerations

### Database
- Supabase scales automatically on paid plans
- Consider connection pooling for high traffic
- Monitor query performance

### Realtime Connections
- Supabase Realtime scales with your plan
- Consider moving to self-hosted Realtime for very high scale

### WebRTC Infrastructure
- TURN servers need scaling as user base grows
- Consider geographic distribution of TURN servers
- Monitor TURN usage and costs

## Backup and Disaster Recovery

1. **Database Backups**:
   - Supabase provides automated backups on paid plans
   - Export schema regularly
   - Test restoration procedures

2. **Code Backups**:
   - Keep code in Git
   - Tag releases
   - Document deployment procedures

## Maintenance

### Regular Tasks

**Daily**:
- Monitor error logs
- Review reported content
- Check system health

**Weekly**:
- Review analytics
- Check Supabase usage
- Update admin on trends

**Monthly**:
- Security updates
- Performance review
- Cost analysis

### Automated Cleanup

Already implemented:
- Stale sessions (2 minute timeout)
- Expired signaling messages (5 minute TTL)

Consider adding:
- Old report cleanup (after resolution)
- Inactive user cleanup (optional)

## Troubleshooting

### Common Issues

**Video calls not connecting**:
- Check TURN servers are configured
- Verify ICE servers configuration
- Check browser console for WebRTC errors
- Test on different networks

**Authentication issues**:
- Verify Supabase credentials
- Check redirect URLs
- Verify email templates are sent
- Check spam folders

**Matching not working**:
- Check active_sessions heartbeat updates
- Verify RLS policies
- Check for stale session cleanup

**Admin access denied**:
- Verify admin_roles entry exists
- Check RLS policies for admin_roles
- Use correct Supabase credentials

## Support

For deployment issues:
- Supabase: https://supabase.com/docs
- Cloudflare: https://developers.cloudflare.com/pages
- Netlify: https://docs.netlify.com
- Vercel: https://vercel.com/docs

---

Remember: **Test thoroughly in staging before deploying to production!**
