# Zevu AI — Cloudflare Worker multi-model router

Optional streaming proxy for Zevu AI. The live app currently uses the Render
backend (`zevu-ai-backend.onrender.com`); this Worker is an alternative/faster
edge router. It is **not deployed yet** — deploy only with your own Cloudflare
account. Never put API keys in GitHub Pages JS or in this repo.

## Models
| Route | Provider |
|---|---|
| `zevu-spark` | Gemini (fallback OpenAI) |
| `gemini` | Google Gemini API |
| `claude` | Anthropic Messages API |
| `chatgpt` | OpenAI Chat API |
| `muse-agent` | Agent mode on Gemini/OpenAI + approval cards in UI (Muse has no public API key) |

Response: SSE stream, `data: {"delta":"..."}` lines, ending `data: [DONE]`.
CORS allowed: `https://shiva9555.github.io`, localhost dev origins.

## Deploy steps (your Cloudflare account)
```bash
npm install -g wrangler
cd cloudflare
wrangler login
wrangler secret put GEMINI_API_KEY
wrangler secret put ANTHROPIC_API_KEY
wrangler secret put OPENAI_API_KEY
wrangler secret put GOOGLE_CLIENT_ID
wrangler secret put GOOGLE_CLIENT_SECRET
wrangler deploy
```
Wrangler prints your Worker URL, e.g. `https://zevu-ai-router.<you>.workers.dev`.
Then point the Zevu frontend chat endpoint to that URL (keep Render as fallback).

## Take Task
Already implemented in the live frontend (`index.html`): Take Task modal,
`localStorage` key `zevu_tasks_v1`, Goals badge + checklist, status
Pending/In Progress/Done, and `zevu-task` JSON block parsing from model
replies. No duplicate JS file is needed.

## Deploy script + smoke tests
```bash
bash deploy-worker.sh   # wraps: npx wrangler deploy (secrets set once, see script)
```
Replace `<WORKER_URL>` / `<OPTIONAL_TOKEN>`:
```bash
# A. CORS preflight (expect Access-Control-Allow-Origin: https://shiva9555.github.io)
curl -i -X OPTIONS "<WORKER_URL>" -H "Origin: https://shiva9555.github.io" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type, Authorization"
# B. Disallowed origin (expect 403)
curl -i -X POST "<WORKER_URL>" -H "Origin: https://evil.example.com" \
  -H "Content-Type: application/json" \
  -d '{"model":"gemini","messages":[{"role":"user","content":"ping"}]}'
# C. Streaming chat SSE (expect data: {"delta":...} ... data: [DONE])
curl -N -X POST "<WORKER_URL>" -H "Origin: https://shiva9555.github.io" \
  -H "Content-Type: application/json" -H "Authorization: Bearer <OPTIONAL_TOKEN>" \
  -d '{"model":"gemini","messages":[{"role":"user","content":"Reply with one word: ready"}]}'
```

## Google OAuth exchange
`POST /oauth/google/exchange` with `{code, codeVerifier, redirectUri}`.
Secret stays server-side; tokens are never returned to the browser.
Optional KV binding `ZEVU_TOKENS` persists tokens server-side; without it the
exchange succeeds but tokens are not stored. Live app currently exchanges via
the Render backend (`/auth/google/exchange`); this route is the Worker option.
