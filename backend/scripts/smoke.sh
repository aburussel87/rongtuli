#!/usr/bin/env bash
# API smoke test against a running server (default http://localhost:4000).
# Uses the seeded demo members and the API's OTP_FIXED_CODE (default 12345, override with OTP_CODE).
# Creates and then deletes one artwork.
set -uo pipefail
API="${API:-http://localhost:4000/api}"
JAR="$(mktemp)"; JAR2="$(mktemp)"; PASS=0; FAIL=0; OTP="${OTP_CODE:-12345}"
trap 'rm -f "$JAR" "$JAR2" /tmp/sl_body.$$' EXIT
cookie() { awk '$6=="rt_session"{print $7}' "$1"; }

check() { # name expected actual
  if [[ "$2" == "$3" ]]; then PASS=$((PASS+1)); echo "  ✔ $1 ($3)"; else FAIL=$((FAIL+1)); echo "  ✖ $1: expected $2, got $3"; cat /tmp/sl_body.$$ 2>/dev/null | head -c 300; echo; fi
}
req() { # method path [json] [extra curl args...]
  local m="$1" p="$2" d="${3:-}"; shift 3 2>/dev/null || shift $#
  if [[ -n "$d" ]]; then
    curl -s -o /tmp/sl_body.$$ -w '%{http_code}' -X "$m" "$API$p" -H 'Content-Type: application/json' -d "$d" "$@"
  else
    curl -s -o /tmp/sl_body.$$ -w '%{http_code}' -X "$m" "$API$p" "$@"
  fi
}
json() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const o=JSON.parse(s);console.log(eval('o'+process.argv[1]))})" "$1" < /tmp/sl_body.$$; }

echo "Public reads"
check "health" 200 "$(req GET /health)"
check "explore" 200 "$(req GET '/artworks?limit=3')"
check "artwork by slug" 200 "$(req GET /artworks/dusk-over-the-salt-flats)"
check "artist profile" 200 "$(req GET /artists/miraokafor)"
check "unknown artwork → 404" 404 "$(req GET /artworks/00000000-0000-4000-8000-000000000000)"

echo "Auth"
check "me without token → 401" 401 "$(req GET /auth/me)"
check "unknown field rejected → 400" 400 "$(req POST /auth/email-code '{"email":"mira@example.com","admin":true}')"
check "member password login is gone → 404" 404 "$(req POST /auth/login '{"login":"miraokafor","password":"x"}')"
check "send email code" 200 "$(req POST /auth/email-code '{"email":"mira@example.com"}')"
check "wrong code → 401" 401 "$(req POST /auth/email-code/verify '{"email":"mira@example.com","code":"000000"}')"
check "sign in with code (cookie)" 200 "$(req POST /auth/email-code/verify "{\"email\":\"mira@example.com\",\"code\":\"$OTP\"}" -c "$JAR")"
TOKEN="$(cookie "$JAR")"
check "me with cookie" 200 "$(req GET /auth/me '' -b "$JAR")"
check "cookie write without X-Requested-With → 403" 403 "$(req POST /artworks/x/like '' -b "$JAR")"
check "member on admin route → 403" 403 "$(req GET /admin/dashboard '' -b "$JAR")"
check "member on audit log → 403" 403 "$(req GET /audit '' -H "Authorization: Bearer $TOKEN")"
check "member can't use staff login → 401" 401 "$(req POST /auth/staff/login '{"login":"miraokafor","password":"anything-at-all"}')"
check "member on staff list → 403" 403 "$(req GET /admin-users '' -H "Authorization: Bearer $TOKEN")"

echo "Artwork CRUD (bearer)"
H=(-H "Authorization: Bearer $TOKEN")
check "create draft" 201 "$(req POST /artworks '{"title":"Smoke Test Piece","category":"PAINTING","medium":"Gouache","madeHow":"BY_HAND","humanMadeConfirmed":true,"listings":[{"type":"ORIGINAL","name":"Original","priceCents":12000}]}' "${H[@]}")"
ID="$(json .id)"; SLUG="$(json .slug)"
check "bad uuid → 400" 400 "$(req PATCH /artworks/not-a-uuid '{}' "${H[@]}")"
check "publish without image → 400" 400 "$(req POST /artworks/$ID/publish '' "${H[@]}")"
check "update" 200 "$(req PATCH /artworks/$ID '{"description":"<b>bold</b> text"}' "${H[@]}")"
check "description sanitised" "bold text" "$(json .description)"
check "upload image" 201 "$(curl -s -o /tmp/sl_body.$$ -w '%{http_code}' -X POST "$API/artworks/$ID/images" "${H[@]}" -F "images=@$(ls uploads/artworks/*/*/*.webp | head -1);type=image/webp")"
check "fake image (text as png) → 400" 400 "$(printf 'not an image at all, just text' > /tmp/fake.png; curl -s -o /tmp/sl_body.$$ -w '%{http_code}' -X POST "$API/artworks/$ID/images" "${H[@]}" -F 'images=@/tmp/fake.png;type=image/png')"
check "publish" 200 "$(req POST /artworks/$ID/publish '' "${H[@]}")"
check "public sees it" 200 "$(req GET /artworks/$SLUG)"
req POST /auth/email-code '{"email":"sam@example.com"}' >/dev/null
req POST /auth/email-code/verify "{\"email\":\"sam@example.com\",\"code\":\"$OTP\"}" -c "$JAR2" >/dev/null
check "other user can't edit → 403" 403 "$(req PATCH /artworks/$ID '{"title":"hijack"}' -H "Authorization: Bearer $(cookie "$JAR2")")"
check "delete" 200 "$(req DELETE /artworks/$ID '' "${H[@]}")"
check "deleted → 404" 404 "$(req GET /artworks/$SLUG)"

echo "Logout"
check "logout" 200 "$(req POST /auth/logout '' -b "$JAR" -c "$JAR" -H 'X-Requested-With: x')"
check "me after logout → 401" 401 "$(req GET /auth/me '' -b "$JAR")"

echo "Rate limit / lockout"
CODE=""
for i in 1 2 3 4 5 6 7; do CODE="$(req POST /auth/staff/login '{"login":"nobody.here","password":"wrong"}')"; done
check "repeated bad staff logins → 429" 429 "$CODE"

echo; echo "Passed $PASS, failed $FAIL"
[[ $FAIL -eq 0 ]]
