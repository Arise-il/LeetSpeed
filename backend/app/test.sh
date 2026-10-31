
#!/bin/bash

set -euo pipefail

BASE_URL="http://localhost:3000"

# Sign in
RESPONSE=$(curl -fsS -X POST "$BASE_URL/auth/signin" \
  -H "Content-Type: application/json" \
  -d '{"email":"test1@example.er","password":"helloworld"}')

ACCESS_TOKEN=$(echo "$RESPONSE" | jq -er '.accessToken')
REFRESH_TOKEN=$(echo "$RESPONSE" | jq -er '.refreshToken')

echo "1. Testing valid access token:"
curl -i "$BASE_URL/auth/test" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

echo
echo "2. Waiting 20 seconds..."
sleep 20

echo "3. Testing expired access token (expect 401):"
curl -i "$BASE_URL/auth/test" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

echo
echo "4. Refreshing access token:"
REFRESH_RESPONSE=$(curl -fsS -X POST "$BASE_URL/auth/refresh" \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg token "$REFRESH_TOKEN" \
    '{refreshToken: $token}')")

NEW_ACCESS_TOKEN=$(echo "$REFRESH_RESPONSE" | jq -er '.accessToken')

echo "Refresh successful!"

echo
echo "5. Testing new access token (expect 200):"
curl -i "$BASE_URL/auth/test" \
  -H "Authorization: Bearer $NEW_ACCESS_TOKEN"

echo
