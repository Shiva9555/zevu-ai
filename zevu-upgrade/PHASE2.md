# Zevu AI Phase 2 — Muse-like features

Hi Siva. Phase 2 adds the overall Muse AI feature list to Zevu.
Old design files are not changed. Nothing is deleted.
Mock mode works with no API key. No secrets in this code.

## What is added

Backend (`zevu-upgrade/backend/`):
- `streaming.py` — chat streaming (SSE), words come one by one. POST `/chat/stream`
- `memory.py` — memory per user + agent name/avatar/personality settings
- `goals.py` — goals with progress % and daily tasks
- `spaces.py` — Spaces creator: job tracker, study, dashboard, checklist
- `browser_tool.py` — read public web page; form submit = draft + approval first
- `calendar_tool.py` — events and reminders; Google Calendar sync after OAuth
- `social.py` — LinkedIn/social post draft, publish only after approval
- `media.py` — image/video generation skills (provider API via env)
- `voice.py` — voice config; real voice in browser, no key needed
- `background.py` — daily background jobs: job search drafts, reminders, daily plan
- `users.py` — login per user, private data (one user cannot see another)
- `plans.py` — Free / Plus plans and daily limits
- `tests/test_phase2.py` — tests for memory, goals, plans, login privacy

Already from Phase 1: chat router fallback (Gemini/Claude/GPT), Google
OAuth, Gmail draft, Drive, approval card with SHA-256 (`guardrail.py`),
music AI, job application draft.

Frontend (`zevu-upgrade/frontend/`):
- `features.js` + `features.css` — personality, memory, goals/tasks,
  spaces, calendar, voice mic button (Web Speech API), plans pricing,
  mobile/WhatsApp note. Add both files to `index.html` to show the panel.

## How to switch on in backend

In `backend/main.py` add imports and include routers, for example:

```python
from memory import router as memory_router
from goals import router as goals_router
from spaces import router as spaces_router
from streaming import router as streaming_router
from users import router as users_router
from plans import router as plans_router
# ... browser_tool, calendar_tool, social, media, voice, background
app.include_router(memory_router)
app.include_router(goals_router)
app.include_router(spaces_router)
app.include_router(streaming_router)
app.include_router(users_router)
app.include_router(plans_router)
```

## Env vars (Render Environment only, never GitHub, never chat)

- AI keys from Phase 1: `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`
- Google OAuth: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- Optional media: `IMAGE_API_URL`, `VIDEO_API_URL` + provider keys
- `DATABASE_URL` for production database

## Next deploy steps

1. Render: deploy backend from `zevu-upgrade/backend` (existing service or new).
2. Put API keys in Render → Environment. Do not send keys in chat.
3. Put Render URL in frontend `config.js`.
4. Add `features.css` + `features.js` to frontend `index.html`.
5. Test: chat stream, memory add, goal add, voice mic, approval draft.
6. Background: add a Render Cron Job running `python background.py` daily.

## Honest limits

- WhatsApp chat needs a WhatsApp Business API account and approval.
- Real payment for Plus needs Razorpay/Stripe account and keys.
- Mobile app needs React Native build + Play Store/App Store accounts.
  Till then, add the website to phone home screen for app feel.
- Free Render sleeps when idle; first request is slow, and true
  always-on background work needs cron or a paid instance.
- Gmail/Drive/Calendar real data needs Google OAuth connect by the user.
- Image/video/music real generation needs provider API keys (paid/free tiers).

## Browse + Google connect

- Frontend buttons: **Connect Google** and **Browse** (in `zevu-live-chat.js`).
- Backend routes: `GET /auth/google/start`, `GET /auth/google/callback`,
  `GET /auth/google/status`, `GET /browse?url=https://example.com`.
- Render Environment (backend only, never in code/chat):
  `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `GOOGLE_REDIRECT_URI=https://zevu-ai-backend.onrender.com/auth/google/callback`,
  `FRONTEND_URL=https://shiva9555.github.io/zevu-ai`,
  `TOKEN_ENCRYPTION_KEY` (Fernet key, recommended).
- Google Cloud Console: add exact redirect URI
  `https://zevu-ai-backend.onrender.com/auth/google/callback`.
- Tokens are stored backend only and never returned to frontend.
