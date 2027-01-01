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
wrangler deploy
```
Wrangler prints your Worker URL, e.g. `https://zevu-ai-router.<you>.workers.dev`.
Then point the Zevu frontend chat endpoint to that URL (keep Render as fallback).

## Take Task
Already implemented in the live frontend (`index.html`): Take Task modal,
`localStorage` key `zevu_tasks_v1`, Goals badge + checklist, status
Pending/In Progress/Done, and `zevu-task` JSON block parsing from model
replies. No duplicate JS file is needed.
