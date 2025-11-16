#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'

# Integration smoke test for server-nest
# Save as test_integration.sh, then: chmod +x test_integration.sh && ./test_integration.sh

# Requirements: curl, jq, psql, env .env file with DATABASE_URL
# The script will try to source .env from project root. If unavailable it continues.

# ---- helper functions ----
info() { echo -e "\n\033[1;34m[INFO]\033[0m $*\n"; }
ok()   { echo -e "\033[1;32m[ OK ]\033[0m $*"; }
err()  { echo -e "\033[1;31m[ERR]\033[0m $*"; }

# load .env if present
if [ -f .env ]; then
  info "Sourcing .env"
  # shellcheck disable=SC1091
  set -o allexport; source .env; set +o allexport
else
  info ".env not found in $(pwd) — continuing (must set DATABASE_URL env var if needed)."
fi

HOST="${HOST:-http://localhost:4000}"

# small wrapper for curl
do_curl() {
  local method=$1 url=$2 data=$3 auth=$4
  if [ -n "${data:-}" ]; then
    if [ -n "${auth:-}" ]; then
      curl -s -w "\n%{http_code}" -X "$method" "$url" -H "Authorization: Bearer $auth" -H "Content-Type: application/json" -d "$data"
    else
      curl -s -w "\n%{http_code}" -X "$method" "$url" -H "Content-Type: application/json" -d "$data"
    fi
  else
    if [ -n "${auth:-}" ]; then
      curl -s -w "\n%{http_code}" -X "$method" "$url" -H "Authorization: Bearer $auth"
    else
      curl -s -w "\n%{http_code}" -X "$method" "$url"
    fi
  fi
}

# ---- discover resources via DB (if DATABASE_URL available) ----
PRODUCT_ID=""
RETAILER_ID=""
WHOLESALE_PRODUCT_ID=""

if [ -n "${DATABASE_URL:-}" ]; then
  info "Discovering example IDs from DB via psql..."
  PRODUCT_ID=$(psql "$DATABASE_URL" -Atc 'SELECT "id" FROM "Product" LIMIT 1;' || true)
  RETAILER_ID=$(psql "$DATABASE_URL" -Atc 'SELECT "id" FROM "Retailer" LIMIT 1;' || true)
  WHOLESALE_PRODUCT_ID=$(psql "$DATABASE_URL" -Atc 'SELECT "id" FROM "WholesaleProduct" LIMIT 1;' || true)
  info "Found: PRODUCT_ID=${PRODUCT_ID:-<none>}, RETAILER_ID=${RETAILER_ID:-<none>}, WHOLESALE_PRODUCT_ID=${WHOLESALE_PRODUCT_ID:-<none>}"
else
  info "DATABASE_URL not set — skipping DB discovery. You can export DATABASE_URL to enable discovery."
fi

# ---- tests ----
echo
info "1) Basic products listing (GET /products)"
RESP=$(do_curl GET "$HOST/products" "" "")
BODY=$(printf "%s" "$RESP" | sed '$d')
CODE=$(printf "%s" "$RESP" | tail -n1)
echo "HTTP $CODE"
if command -v jq >/dev/null 2>&1; then
  echo "$BODY" | jq . || echo "$BODY"
else
  echo "$BODY"
fi
[ "$CODE" -ge 200 ] && [ "$CODE" -lt 300 ] && ok "Products list endpoint reachable" || err "Products list failed (HTTP $CODE)"

# a) products?hasWholesale=true
info "1b) Products with wholesale offers (hasWholesale=true)"
RESP=$(do_curl GET "$HOST/products?hasWholesale=true&limit=10" "" "")
BODY=$(printf "%s" "$RESP" | sed '$d'); CODE=$(printf "%s" "$RESP" | tail -n1)
echo "HTTP $CODE"
if command -v jq >/dev/null 2>&1; then echo "$BODY" | jq . || echo "$BODY"; else echo "$BODY"; fi
[ "$CODE" -ge 200 ] && [ "$CODE" -lt 300 ] && ok "hasWholesale filter reachable" || err "hasWholesale failed (HTTP $CODE)"

# 2) Product details + offers
if [ -n "$PRODUCT_ID" ]; then
  info "2) Product details GET /products/$PRODUCT_ID"
  RESP=$(do_curl GET "$HOST/products/$PRODUCT_ID" "" "")
  BODY=$(printf "%s" "$RESP" | sed '$d'); CODE=$(printf "%s" "$RESP" | tail -n1)
  echo "HTTP $CODE"
  if command -v jq >/dev/null 2>&1; then echo "$BODY" | jq . || echo "$BODY"; else echo "$BODY"; fi
  if [ "$CODE" -ge 200 ] && [ "$CODE" -lt 300 ]; then ok "Product details OK"; else err "Product detail failed (HTTP $CODE)"; fi

  info "2b) Cheapest offer GET /products/$PRODUCT_ID/cheapest-offer"
  RESP=$(do_curl GET "$HOST/products/$PRODUCT_ID/cheapest-offer" "" "")
  BODY=$(printf "%s" "$RESP" | sed '$d'); CODE=$(printf "%s" "$RESP" | tail -n1)
  echo "HTTP $CODE"
  if command -v jq >/dev/null 2>&1; then echo "$BODY" | jq . || echo "$BODY"; else echo "$BODY"; fi
  if [ "$CODE" -ge 200 ] && [ "$CODE" -lt 300 ]; then ok "Cheapest-offer OK"; else err "Cheapest-offer failed (HTTP $CODE)"; fi
else
  info "Skipping product-specific tests because PRODUCT_ID was not found in DB."
fi

# 3) Retailer proxy products
if [ -n "$RETAILER_ID" ]; then
  info "3) Retailer proxy products GET /retailers/$RETAILER_ID/proxy-products"
  RESP=$(do_curl GET "$HOST/retailers/$RETAILER_ID/proxy-products" "" "")
  BODY=$(printf "%s" "$RESP" | sed '$d'); CODE=$(printf "%s" "$RESP" | tail -n1)
  echo "HTTP $CODE"
  if command -v jq >/dev/null 2>&1; then echo "$BODY" | jq . || echo "$BODY"; else echo "$BODY"; fi
  if [ "$CODE" -ge 200 ] && [ "$CODE" -lt 300 ]; then ok "Retailer proxy-products OK"; else err "Retailer proxy-products failed (HTTP $CODE)"; fi
else
  info "Skipping retailer proxy-products test because RETAILER_ID was not found in DB."
fi

# 4) Wholesaler endpoints (if wholesale product exists)
if [ -n "$WHOLESALE_PRODUCT_ID" ]; then
  info "4) GET wholesale product by id (via DB id) — ensure fetch works"
  RESP=$(do_curl GET "$HOST/wholesalers" "" "")
  BODY=$(printf "%s" "$RESP" | sed '$d'); CODE=$(printf "%s" "$RESP" | tail -n1)
  echo "HTTP $CODE"
  if command -v jq >/dev/null 2>&1; then echo "$BODY" | jq . || echo "$BODY"; else echo "$BODY"; fi
  [ "$CODE" -ge 200 ] && [ "$CODE" -lt 300 ] && ok "Wholesalers listing OK" || err "Wholesalers listing failed (HTTP $CODE)"
else
  info "Skipping some wholesale checks because no WholesaleProduct found in DB."
fi

# 5) Basic auth/otp smoke (if endpoints exist)
info "5) OTP auth smoke: request an OTP and then attempt verify (will use SMTP_DISABLED if set in .env)"
TEST_EMAIL="integ-$(date +%s)@example.com"
info "Using test email: $TEST_EMAIL"

# request
RESP=$(do_curl POST "$HOST/auth/request-otp" "{\"email\":\"$TEST_EMAIL\"}" "")
BODY=$(printf "%s" "$RESP" | sed '$d'); CODE=$(printf "%s" "$RESP" | tail -n1)
echo "request-otp HTTP $CODE"
if [ "$CODE" -ge 200 ] && [ "$CODE" -lt 300 ]; then
  ok "request-otp accepted; OTP was 'sent' (check server console or DB)"
else
  err "request-otp failed (HTTP $CODE)"; echo "$BODY"
fi

# try to read the OTP from the DB if DATABASE_URL present (table otp_codes assumed)
if [ -n "${DATABASE_URL:-}" ]; then
  # try a couple of common table names we used: "Otp" or "otp_codes" or "OtpCode"
  OTP=""
  OTP=$(psql "$DATABASE_URL" -Atc "SELECT code FROM \"Otp\" WHERE email='$TEST_EMAIL' ORDER BY created_at DESC LIMIT 1;" 2>/dev/null || true)
  if [ -z "$OTP" ]; then
    OTP=$(psql "$DATABASE_URL" -Atc "SELECT code FROM otp_codes WHERE email='$TEST_EMAIL' ORDER BY created_at DESC LIMIT 1;" 2>/dev/null || true)
  fi
  if [ -z "$OTP" ]; then
    OTP=$(psql "$DATABASE_URL" -Atc "SELECT code FROM \"OtpCode\" WHERE email='$TEST_EMAIL' ORDER BY created_at DESC LIMIT 1;" 2>/dev/null || true)
  fi
  if [ -n "$OTP" ]; then
    info "Found OTP in DB: $OTP — attempting verify"
    RESP=$(do_curl POST "$HOST/auth/verify-otp" "{\"email\":\"$TEST_EMAIL\",\"code\":\"$OTP\"}" "")
    BODY=$(printf "%s" "$RESP" | sed '$d'); CODE=$(printf "%s" "$RESP" | tail -n1)
    echo "verify-otp HTTP $CODE"
    if [ "$CODE" -ge 200 ] && [ "$CODE" -lt 300 ]; then
      ok "verify-otp succeeded (token returned)"
      if command -v jq >/dev/null 2>&1; then echo "$BODY" | jq . || echo "$BODY"; else echo "$BODY"; fi
    else
      err "verify-otp failed (HTTP $CODE)"; echo "$BODY"
    fi
  else
    info "Could not find OTP in DB automatically. If SMTP_DISABLED=true, check server logs for printed OTP or run verify manually."
  fi
else
  info "DATABASE_URL not available so script cannot auto-read OTP from DB. Check server console for OTP and verify manually if desired."
fi

info "Integration tests completed."
