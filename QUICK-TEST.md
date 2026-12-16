# Quick Test Guide

## Setup (One Time)

### Browser A (Chrome Regular)
1. Open http://localhost:8000
2. Sign in with Account 1
3. Open DevTools (F12)
4. Keep this window open

### Browser B (Chrome Incognito)
1. Open http://localhost:8000 in Incognito mode
2. Sign in with Account 2 (DIFFERENT account)
3. Open DevTools (F12)
4. Position windows side by side

## If You Have Test Blocks

### In BOTH browser consoles:

```javascript
// Copy/paste the entire contents of debug-console-commands.js
// Then run:
await fullCleanup()
```

Refresh both browsers after cleanup.

## Test Matching

### Browser A
1. Dashboard → Click "Start Matching"
2. Watch console for:
```
[Matching] Starting search...
[Matching] ✓ User is now searching
[Matching] Looking for match...
```

### Browser B
1. Dashboard → Click "Start Matching"
2. Should immediately match
3. Watch console for:
```
[Matching] ✓ Match created with: <uuid-A>
[WebRTC] Subscription ready, creating offer...
[WebRTC] Offer created and sent
```

### Browser A (Receives Match)
Watch console for:
```
[Matching] ✓ Match found with: <uuid-B>
[WebRTC] Signal received: offer from <uuid-B>
[WebRTC] Answer created and sent
[WebRTC] ✓ Remote stream connected
```

## Success ✅

Both browsers should show:
- Remote video stream
- Local video (picture-in-picture)
- Controls visible
- "Connected" status

## If It Doesn't Work

### Check Supabase Client
```javascript
console.log('Client OK:', !!window.supabaseClient);
console.log('Has from:', typeof window.supabaseClient.from === 'function');
console.log('Has channel:', typeof window.supabaseClient.channel === 'function');
```

Should all be `true`.

### Check Your Session
```javascript
// In debug console:
await getMySession()
```

Should show your active session.

### Check Blocks
```javascript
await getMyBlocks()        // Users you blocked
await getWhoBlockedMe()    // Users who blocked you
```

If the other test user appears, clear blocks:
```javascript
await clearBlocksWith('paste-other-user-id-here')
```

### Check Searching Users
```javascript
await getSearchingUsers()
```

Should show the other user when they're searching.

### Full Reset
```javascript
await fullCleanup()
// Then refresh both browsers
```

## Common Issues

### "No matches found"
- Other user hasn't started searching yet
- One user has blocked the other
- RLS policies preventing match (check Supabase logs)

### "Match found" but no video
- Camera/mic permissions not granted
- Check WebRTC logs in console
- Verify offer/answer exchange happened
- May need TURN server for certain networks

### "supabase.from is not a function"
- Old cached JavaScript
- Hard refresh both browsers (Cmd+Shift+R / Ctrl+Shift+F5)

### Empty console logs
- DevTools opened too late
- Refresh with DevTools already open

## Expected Timeline

```
0:00 - Browser A: Start searching
0:03 - Browser B: Start searching → Match created
0:04 - WebRTC: Subscription ready, offer sent
0:05 - WebRTC: Answer received, ICE exchange
0:07 - WebRTC: Connected, video streams active
```

Total time: **~7 seconds** from both users clicking "Start Matching"
