#!/bin/bash
# Start Vite dev server
cd "/Users/nityam/Downloads/Bliend Chat"

# Kill any existing processes
killall -9 node npm 2>/dev/null
sleep 1

# Remove lock files
rm -rf node_modules/.vite

# Start Vite in the foreground (keep terminal open)
echo "Starting Vite dev server..."
echo "Press Ctrl+C to stop"
echo ""
npm run dev
