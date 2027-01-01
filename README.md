# Zevu AI — by KURUVA SIVA

Muse-style AI chat app with **Jaddo** (pink avatar, `jaddo-avatar.webp`) in the center.

## Zevu Task Routing Engine
Zevu AI is an **engine you can route a task to**. Forward any task — "route this task: apply for a job TCS Data Scientist", "forward this: LinkedIn message reply", PDF create, search, reminder, open Gmail/YouTube — and the engine (`zevu-task.js`) routes it to the right lane: direct open, inline draft card, PDF download, search, reminder, browser panel, or the approval task loop (plan → draft → your approval → official site → proof). Nothing is submitted, posted or sent without approval.

## Steps 1–10 status

| Step | What | Status |
|---|---|---|
| 1 | Flutter app login + chat (`flutter_app/`) | ✅ Code ready (needs Flutter SDK to build) |
| 2 | Backend + memory (`backend/store.js`, `/api/auth/*`, `/api/memory`) | ✅ Works (JSON store; move to Postgres for scale) |
| 3 | Gemini/Claude API via env keys | ⚠️ Code ready — Siva must add `GEMINI_API_KEY` on Render |
| 4 | Voice in/out + image create (web UI) | ✅ Works in browser (Web Speech + image hook) |
| 5 | Browser agent (LinkedIn post / job apply) | ⚠️ Plan + approval gate only — needs logged-in browser worker |
| 6 | Connectors Gmail/Drive/Calendar/Instagram/WhatsApp/GitHub | ⚠️ Config ready — needs OAuth app keys in env |
| 7 | MCP tools server (`backend/mcp-server.js`) | ✅ Runs over stdio |
| 8 | Approval system (UI confirm + `/api/approvals`) | ✅ Works |
| 9 | Razorpay ₹199/₹499/₹899/₹1,499 | ⚠️ Order code ready — needs Razorpay keys in env |
| 10 | Play Store + App Store publish | 📋 Checklist in `PUBLISH.md` — needs $25 / $99 accounts |

Jaddo status symbol: pink avatar + name pill + live status (Ready / Thinking… / Working… / Reviewing files…) in the web header and Flutter app bar.

## Design (A–Z)
- **Sidebar tabs** — New chat, Search, Chats / Projects / Code / Artifacts, Settings
- **Jaddo center** — mascot hero, greeting, suggestions, composer
- **Bottom pill nav** — floating pill (`design.js`), scrollable, with Connect + Settings
- **Connectors** — GitHub, Gmail, Google Drive, Calendar, WhatsApp (toggles saved on device; OAuth via backend)
- **Settings** — Render backend URL, `/api/health` test, theme toggle

## Backend (Render-ready)
Zero-dependency Node server in `server.js`:
- `GET /api/health` · `GET /api/connectors` · `POST /api/chat {message}`
- Serves the static app; real AI via `GEMINI_API_KEY` (free) or `CLAUDE_API_KEY` from environment only — step-by-step key guide in `backend/README.md`

### Deploy on Render
1. Render Dashboard → New → Blueprint → connect this repo (`render.yaml` is auto-detected), or New Web Service with Build `npm install`, Start `npm start`.
2. Add env vars from `.env.example` (never commit real keys).
3. Open `https://<your-service>.onrender.com/api/health`, then paste the service URL in Zevu → Settings.

### Run locally
```bash
npm start   # http://localhost:3000
```

Live demo: https://shiva9555.github.io/zevu-ai/
