# Zevu AI — by KURUVA SIVA

Muse-style AI chat app with **Jaddo** in the center.

## Design (A–Z)
- **Sidebar tabs** — New chat, Search, Chats / Projects / Code / Artifacts, Settings
- **Jaddo center** — mascot hero, greeting, suggestions, composer
- **Bottom pill nav** — floating pill (`design.js`), scrollable, with Connect + Settings
- **Connectors** — GitHub, Gmail, Google Drive, Calendar, WhatsApp (toggles saved on device; OAuth via backend)
- **Settings** — Render backend URL, `/api/health` test, theme toggle

## Backend (Render-ready)
Zero-dependency Node server in `server.js`:
- `GET /api/health` · `GET /api/connectors` · `POST /api/chat {message}`
- Serves the static app; optional OpenAI-compatible AI via `AI_API_URL` + `AI_API_KEY` + `AI_MODEL` (see `.env.example`)

### Deploy on Render
1. Render Dashboard → New → Blueprint → connect this repo (`render.yaml` is auto-detected), or New Web Service with Build `npm install`, Start `npm start`.
2. Add env vars from `.env.example` (never commit real keys).
3. Open `https://<your-service>.onrender.com/api/health`, then paste the service URL in Zevu → Settings.

### Run locally
```bash
npm start   # http://localhost:3000
```

Live demo: https://shiva9555.github.io/zevu-ai/
