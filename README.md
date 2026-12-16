# Bliend Chat - Random Video Chat Platform

A complete, modern random video chat platform built with Supabase, WebRTC, and vanilla JavaScript. Connect with random strangers around the world through video chat.

## Features

✅ **Authentication**
- Email/password signup with email verification
- Google OAuth login
- Password reset functionality
- Secure session management

✅ **User Profiles**
- Name, gender, and date of birth
- 18+ age verification
- Camera verification with face detection
- Profile completion tracking

✅ **Random Video Matching**
- Real-time matching system
- WebRTC peer-to-peer video calling
- HD video and audio
- Next/Skip functionality
- Block and report system

✅ **Safety Features**
- Report users (fake profile, harassment, nudity, spam)
- Block users permanently
- Auto-suspension after 3 reports
- Admin dashboard for moderation
- No recording or storing of conversations

✅ **Admin Dashboard**
- View all users and reports
- Suspend/restore/ban accounts
- Configure system settings
- View platform statistics

## Technology Stack

- **Frontend**: HTML, CSS, JavaScript (Vanilla)
- **Backend**: Supabase (PostgreSQL + Realtime + Auth)
- **Video**: WebRTC with STUN servers
- **Authentication**: Supabase Auth + Google OAuth
- **Database**: PostgreSQL with Row Level Security (RLS)
- **Real-time**: Supabase Realtime for matching and signaling

## Project Structure

```
bliend-chat/
├── index.html              # Landing page
├── login.html              # Login page
├── signup.html             # Signup page
├── dashboard.html          # User dashboard
├── profile.html            # Profile setup
├── video-chat.html         # Video chat interface
├── css/
│   └── style.css          # Main stylesheet
├── js/
│   ├── supabase.js        # Supabase configuration
│   ├── auth.js            # Authentication handlers
│   ├── profile.js         # Profile management
│   ├── matching.js        # Matching system
│   ├── webrtc.js          # WebRTC manager
│   └── reports.js         # Reporting system
├── admin/
│   ├── index.html         # Admin dashboard
│   ├── users.html         # User management
│   ├── reports.html       # Reports management
│   └── settings.html      # System settings
├── supabase/
│   ├── schema.sql         # Database schema
│   ├── policies.sql       # RLS policies
│   └── functions/         # Edge Functions (optional)
└── README.md
```

## Setup Instructions

### 1. Prerequisites

- A Supabase account (free tier is sufficient to start)
- A web server or local development environment
- Google Cloud Console account (for Google OAuth)

### 2. Supabase Setup

1. **Create a new Supabase project** at [supabase.com](https://supabase.com)

2. **Run the database schema**:
   - Go to SQL Editor in Supabase Dashboard
   - Copy contents of `supabase/schema.sql`
   - Run the SQL script
   - Copy contents of `supabase/policies.sql`
   - Run the SQL script

3. **Configure Authentication**:
   - Go to Authentication > Settings
   - Enable Email provider
   - Configure email templates (optional but recommended)
   - Set Site URL to your domain (e.g., `https://yourdomain.com` or `http://localhost:8000` for local)

4. **Enable Google OAuth** (optional but recommended):
   - Go to [Google Cloud Console](https://console.cloud.google.com)
   - Create a new project or use existing one
   - Enable Google+ API
   - Create OAuth 2.0 credentials
   - Add authorized redirect URI: `https://[your-project-ref].supabase.co/auth/v1/callback`
   - Copy Client ID and Client Secret
   - In Supabase Dashboard > Authentication > Providers > Google:
     - Enable Google provider
     - Paste Client ID and Client Secret
     - Save

5. **Get your Supabase credentials**:
   - Go to Project Settings > API
   - Copy your Project URL
   - Copy your `anon/public` key
   - **NEVER use the service_role key in frontend code**

### 3. Configure the Application

1. **Update Supabase credentials** in `js/supabase.js`:
   ```javascript
   const SUPABASE_URL = 'https://your-project.supabase.co';
   const SUPABASE_ANON_KEY = 'your-anon-key-here';
   ```

2. **Configure CORS** (if deploying):
   - In Supabase Dashboard > Settings > API
   - Add your domain to allowed origins

### 4. Create First Admin User

After creating your first user account:

1. Go to Supabase Dashboard > SQL Editor
2. Run this SQL to make yourself admin:
   ```sql
   INSERT INTO admin_roles (user_id, role)
   VALUES ('your-user-id-here', 'super_admin');
   ```
3. Find your user ID in Authentication > Users

### 5. Local Development

1. **Serve the files**:
   ```bash
   # Using Python 3
   python3 -m http.server 8000
   
   # Using Node.js http-server
   npx http-server -p 8000
   
   # Using PHP
   php -S localhost:8000
   ```

2. **Open in browser**:
   ```
   http://localhost:8000
   ```

3. **Test the application**:
   - Create an account
   - Complete your profile
   - Try video matching

### 6. Production Deployment

For production deployment:

1. **Configure TURN Servers**:
   - STUN servers work for direct connections only
   - TURN servers are REQUIRED for users behind restrictive NATs/firewalls
   - Recommended services: Twilio, Xirsys, or self-hosted Coturn
   - Update `ICE_SERVERS` configuration in `js/supabase.js`

2. **Enable HTTPS**:
   - Required for camera/microphone access
   - Use Cloudflare Pages, Netlify, Vercel, or your own SSL certificate

3. **Configure environment variables**:
   - Use environment-specific configuration
   - Never commit credentials to version control

4. **Set up monitoring**:
   - Monitor Supabase usage in Dashboard
   - Set up error tracking
   - Monitor WebRTC connection success rates

5. **Configure email templates** in Supabase:
   - Customize verification emails
   - Customize password reset emails
   - Add your branding

## Important Security Notes

### Database Security
- ✅ Row Level Security (RLS) is enabled on all tables
- ✅ Users can only access their own data and public matching data
- ✅ Admin operations require `admin_roles` check
- ✅ Automatic cleanup of stale sessions and signaling data

### Authentication
- ✅ Email verification required before matching
- ✅ Passwords hashed by Supabase Auth
- ✅ Secure session management
- ✅ Google OAuth integration

### Admin Access
- ⚠️ Admin authorization must be verified server-side
- ⚠️ Check `admin_roles` table in RLS policies
- ⚠️ Never rely on frontend-only admin checks

### WebRTC Security
- ✅ Peer-to-peer connections (no video routed through server)
- ✅ No recording or storage of calls
- ✅ Temporary signaling data auto-deleted
- ⚠️ TURN servers needed for production reliability

## WebRTC Signaling Protocol

The application uses Supabase Realtime + PostgreSQL for WebRTC signaling:

1. **Offer**: Initiator creates offer and stores in `signaling` table
2. **Answer**: Receiver creates answer and stores in `signaling` table
3. **ICE Candidates**: Both peers exchange ICE candidates via `signaling` table
4. **Cleanup**: Signaling messages deleted after call ends or expire after 5 minutes

This protocol is designed to be reusable by the Flutter mobile app.

## Known Limitations

### WebRTC Connection Reliability
- ✅ Works great on most home/mobile networks
- ⚠️ May fail on corporate/educational networks with strict firewalls
- ⚠️ Requires TURN servers for ~15-20% of connections
- ⚠️ Not tested worldwide without TURN infrastructure

### Face Verification
- ⚠️ Current implementation is a placeholder
- ⚠️ For production, integrate TensorFlow.js, MediaPipe, or Face-api.js
- ⚠️ Gender classification should not be used to verify user-selected gender

### Scalability
- ✅ Supabase free tier: Good for testing and small deployments
- ⚠️ For large scale: Upgrade Supabase plan and implement rate limiting

## Future Flutter App

This architecture is designed for Flutter compatibility:

- Same Supabase project and database schema
- Same authentication (Supabase Auth SDK for Flutter)
- Same WebRTC signaling protocol
- Same business logic and RLS policies
- Flutter can implement the same matching and reporting flows

## Testing Checklist

Before deploying to production:

- [ ] Email signup and verification works
- [ ] Google OAuth login works
- [ ] Profile setup and age verification works
- [ ] Face verification (or skip) works
- [ ] Video matching finds users
- [ ] WebRTC video call connects successfully
- [ ] Audio and video controls work
- [ ] Next/Skip finds new match
- [ ] Report user creates report in database
- [ ] Block user prevents future matching
- [ ] Auto-suspension triggers after 3 reports
- [ ] Admin can view users and reports
- [ ] Admin can suspend/restore users
- [ ] RLS policies prevent unauthorized access
- [ ] Stale sessions are cleaned up
- [ ] Camera permissions work on mobile browsers

## Browser Support

- ✅ Chrome/Edge (recommended)
- ✅ Firefox
- ✅ Safari (iOS 11+)
- ⚠️ WebRTC support required
- ⚠️ Camera/microphone permissions required

## Support and Contribution

This is a complete starter project. Key areas for enhancement:

1. **Production-grade face detection** (TensorFlow.js or MediaPipe)
2. **TURN server infrastructure** for reliable global connections
3. **Advanced matching algorithms** (by region, interests, etc.)
4. **Chat text messages** during video calls
5. **User preferences** for matching
6. **More comprehensive admin tools**
7. **Analytics and monitoring**
8. **Mobile app optimization**

## License

This project is provided as-is for educational and commercial use.

## Disclaimer

**18+ Platform**: This platform is designed for adults only. Users must verify they are 18 years or older.

**Content Moderation**: Active moderation and clear community guidelines are essential for any video chat platform. The report/block system is a tool, not a replacement for human moderation.

**WebRTC Reliability**: Peer-to-peer video calling may not work for all users without TURN servers. Test thoroughly with your target audience before launch.

**Privacy**: While the platform does not record conversations, users should be informed about peer-to-peer nature of WebRTC (IP addresses may be visible to peers).

## Contact

For questions about this project:
- Check Supabase documentation: https://supabase.com/docs
- Check WebRTC documentation: https://webrtc.org/getting-started/overview

---

Built with ❤️ using Supabase and WebRTC
