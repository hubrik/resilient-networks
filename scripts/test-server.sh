#!/bin/sh
# Runs the group sync tests against the local Supabase (npx supabase start).
# Set SUPABASE_WORKDIR to use a stack started from another folder.
set -e
STATUS=$(npx -y supabase@latest status -o json ${SUPABASE_WORKDIR:+--workdir "$SUPABASE_WORKDIR"} 2>/dev/null)
get() { printf '%s' "$STATUS" | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).$1"; }
TEST_SUPABASE_URL=$(get API_URL) TEST_SUPABASE_KEY=$(get PUBLISHABLE_KEY) TEST_SUPABASE_DB=$(get DB_URL) TEST_MAIL_URL=$(get MAILPIT_URL) \
  exec node --experimental-strip-types --no-warnings --test --test-concurrency=1 "$@" tests/*.test.ts
