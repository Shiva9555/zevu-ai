# Zevu AI Backend — setup guide for Siva

Simple Node backend. No packages to install.
Routes: `GET /health` · `POST /chat` with JSON `{"message":"hello"}` (also `/api/chat`).

The AI key is read **only from environment variables** (`GEMINI_API_KEY` first — alias `GEMINI_AI_KEY` also accepted —
else `CLAUDE_API_KEY`). Never paste a real key in chat, in the app, or in GitHub.

## Step 1 — Create a FREE Gemini API key (2 minutes)

1. Open **https://aistudio.google.com/apikey** in your browser.
2. Sign in with your Google account.
3. Tap **Create API key** (choose "Create API key in new project" if asked).
4. Copy the key. Keep it private — do not send it to anyone, not even in chat.

## Step 2 — Put the key in Render (where the backend runs)

1. Open **https://dashboard.render.com** and sign in (GitHub login works).
2. **New + → Web Service** → connect the `Shiva9555/zevu-ai` repo.
   - Build command: `npm install`
   - Start command: `node backend/server.js`
   - (Or use the repo root `server.js` with Start `npm start` — same env vars.)
3. Open your service → **Environment** → **Add Environment Variable**:
   - Key: `GEMINI_API_KEY` (or alias `GEMINI_AI_KEY`)  ·  Value: paste your key from Step 1
   - Key: `GEMINI_MODEL`  ·  Value: `gemini-2.0-flash`
4. Save — Render redeploys automatically.

## Step 3 — Check it works

1. Open `https://<your-service>.onrender.com/health`
   → you should see `"aiConfigured":true,"provider":"gemini"`.
2. In the Zevu app → Settings, paste your Render service URL and test.

## Run locally (optional)

```bash
GEMINI_API_KEY=your-key-here node backend/server.js
# then: curl -X POST localhost:3000/chat -H 'Content-Type: application/json' -d '{"message":"hello"}'
```

## Optional: Claude instead of Gemini

Create a key at https://console.anthropic.com (paid), then set
`CLAUDE_API_KEY` in Render Environment the same way. Gemini is checked first,
so remove `GEMINI_API_KEY`/`GEMINI_AI_KEY` if you want Claude to answer.

## Safety rules

- Real key lives ONLY in Render Environment (or a local `.env` never committed).
- If a key ever leaks (screenshot/chat/GitHub), delete it in AI Studio and create a new one.
- `.env.example` in this folder shows the variable names only — no real keys.

## All routes
- `GET /health` or `/api/health` — status + `aiConfigured`
- `POST /api/chat` `{"message":"hello"}` — Gemini (first) or Claude, else honest fallback; saves memory if logged in
- `POST /api/auth/register` `{"name","email","password"}` · `POST /api/auth/login` — scrypt-hashed password, returns Bearer token
- `GET /api/memory` (Bearer) — saved chats
- `GET /api/connectors` — Gmail/Drive/Calendar/Instagram/WhatsApp/GitHub status (`not_configured` until OAuth env set)
- `POST /api/agent/plan` · `GET /api/approvals` · `POST /api/approvals/:id/approve|reject`
- `GET /api/plans` (₹199/₹499/₹899/₹1,499) · `POST /api/payments/order` · `POST /api/payments/verify` (Razorpay, env keys)
- CORS allows `https://shiva9555.github.io` + localhost.

## Deploy on Render (free)
1. dashboard.render.com → New + → Web Service → connect `Shiva9555/zevu-ai` (or Blueprint using root `render.yaml`).
2. Build: `npm install` · Start: `npm start` (root server serves app + API) · Health check: `/api/health`.
3. Environment: add `GEMINI_API_KEY` (or alias `GEMINI_AI_KEY`) (+ optional Razorpay/OAuth names from `.env.example`).
4. Deploy → open `https://<service>.onrender.com/health` → `"aiConfigured":true`.
Note: free Render disk is temporary — accounts/memory reset on redeploy; add Postgres/Supabase later for permanent data.

> Deploy note: upload ALL backend/*.js files (server.js, store.js, connectors.js, agent.js, payments.js, mcp-server.js) — server.js requires connectors/agent/payments, missing any file crashes Render.
