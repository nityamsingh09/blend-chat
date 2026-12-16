#!/bin/bash

echo "================================"
echo "Bliend Chat Route Testing"
echo "================================"
echo ""

PORT=${1:-8000}
BASE_URL="http://localhost:$PORT"

echo "Testing server on port $PORT..."
echo ""

# Test clean URLs
routes=(
  "/"
  "/login"
  "/signup"
  "/dashboard"
  "/profile"
  "/video-chat"
  "/verification"
  "/forgot-password"
  "/privacy"
  "/terms"
  "/guidelines"
  "/admin"
)

echo "Clean URL Tests:"
echo "----------------"
for route in "${routes[@]}"; do
  http_code=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}${route}" 2>/dev/null)
  if [ "$http_code" = "200" ]; then
    echo "✅ $route → $http_code"
  else
    echo "❌ $route → $http_code"
  fi
done

echo ""
echo "404 Test:"
echo "---------"
http_code=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/nonexistent-page" 2>/dev/null)
if [ "$http_code" = "404" ]; then
  echo "✅ /nonexistent-page → $http_code"
else
  echo "❌ /nonexistent-page → $http_code (expected 404)"
fi

echo ""
echo "Content Verification:"
echo "---------------------"
# Test that pages return actual HTML content
video_chat_title=$(curl -s "${BASE_URL}/video-chat" 2>/dev/null | grep -o "<title>.*</title>" | head -1)
if [[ "$video_chat_title" == *"Video Chat"* ]]; then
  echo "✅ /video-chat content: $video_chat_title"
else
  echo "❌ /video-chat content missing or incorrect"
fi

dashboard_title=$(curl -s "${BASE_URL}/dashboard" 2>/dev/null | grep -o "<title>.*</title>" | head -1)
if [[ "$dashboard_title" == *"Dashboard"* ]]; then
  echo "✅ /dashboard content: $dashboard_title"
else
  echo "❌ /dashboard content missing or incorrect"
fi

echo ""
echo "================================"
echo "Testing Complete"
echo "================================"
