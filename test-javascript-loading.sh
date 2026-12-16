#!/bin/bash

echo "================================"
echo "JavaScript Loading Verification"
echo "================================"
echo ""

PORT=8000
BASE_URL="http://localhost:$PORT"

echo "Testing server on port $PORT..."
echo ""

# Test JavaScript files
echo "JavaScript Files:"
echo "-----------------"
js_files=(
  "/js/supabase.js"
  "/js/auth.js"
  "/js/webrtc.js"
  "/js/matching-fixed.js"
  "/js/profile.js"
  "/js/reports.js"
)

for file in "${js_files[@]}"; do
  http_code=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}${file}" 2>/dev/null)
  if [ "$http_code" = "200" ]; then
    echo "✅ $file → $http_code"
  else
    echo "❌ $file → $http_code"
  fi
done

echo ""
echo "CSS Files:"
echo "----------"
css_files=(
  "/css/style.css"
)

for file in "${css_files[@]}"; do
  http_code=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}${file}" 2>/dev/null)
  if [ "$http_code" = "200" ]; then
    echo "✅ $file → $http_code"
  else
    echo "❌ $file → $http_code"
  fi
done

echo ""
echo "Pages with JavaScript:"
echo "----------------------"
pages=(
  "/login"
  "/signup"
  "/dashboard"
  "/profile"
  "/video-chat"
  "/verification"
  "/forgot-password"
)

for page in "${pages[@]}"; do
  http_code=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}${page}" 2>/dev/null)
  if [ "$http_code" = "200" ]; then
    # Count script tags
    script_count=$(curl -s "${BASE_URL}${page}" 2>/dev/null | grep -c 'script src="/js')
    echo "✅ $page → $http_code ($script_count JS files referenced)"
  else
    echo "❌ $page → $http_code"
  fi
done

echo ""
echo "Supabase Configuration Test:"
echo "----------------------------"
# Check if supabase.js contains actual configuration
if curl -s "${BASE_URL}/js/supabase.js" 2>/dev/null | grep -q "amjwayxepayrlvsutshu"; then
  echo "✅ Supabase credentials found in supabase.js"
else
  echo "❌ Supabase credentials NOT found"
fi

if curl -s "${BASE_URL}/js/supabase.js" 2>/dev/null | grep -q "window.SupabaseHelper"; then
  echo "✅ SupabaseHelper export found"
else
  echo "❌ SupabaseHelper export NOT found"
fi

echo ""
echo "================================"
echo "Testing Complete"
echo "================================"
echo ""
echo "Next: Open browser to http://localhost:8000/login"
echo "Check DevTools console for JavaScript errors"
