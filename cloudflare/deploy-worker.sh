#!/usr/bin/env bash
# Zevu AI — deploy Cloudflare Worker multi-model router (your own account).
# Run from this folder:  bash deploy-worker.sh
# Secrets are entered interactively by YOU — never put keys in this repo/chat.
set -euo pipefail
cd "$(dirname "$0")"

# 1. Set upstream secrets once (interactive prompts):
#   npx wrangler secret put GEMINI_API_KEY
#   npx wrangler secret put ANTHROPIC_API_KEY
#   npx wrangler secret put OPENAI_API_KEY
#   npx wrangler secret put ZEVU_PROXY_TOKEN   # optional proxy bearer token

# 2. Deploy Worker
npx wrangler deploy

# 3. Verify live worker URL (wrangler prints it above)
WORKER_URL="${WORKER_URL:-https://zevu-ai-router.<your-subdomain>.workers.dev}"
echo "Deployed to: $WORKER_URL"
echo "Smoke tests: see README.md (CORS preflight, disallowed origin, SSE chat)."
