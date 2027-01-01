# Zevu AI — Personal AI Agent

Built for **Kuruva Siva**. Zevu AI is a Muse-like personal agent: chat, memory-ready backend, Google connect, draft-first approvals, music AI, and autonomous job help.

## Why GitHub Pages alone gave errors
GitHub Pages serves only static files (HTML/CSS/JS). It cannot run Python, hide API keys, store OAuth tokens, or call Gmail safely. Zevu needs two parts:

```text
Frontend (GitHub Pages / Vercel)  ->  Backend FastAPI (Render)  ->  Gemini / Claude / GPT
        chat UI, approval card             OAuth, router, guardrail        Gmail / Drive / Jobs / Music
```

## Architecture
- `frontend/` — beautiful navy/teal static UI. Works on GitHub Pages. Calls backend URL from `config.js`.
- `backend/main.py` — async FastAPI app.
- `backend/router.py` — pluggable adapters: Gemini, Claude, OpenAI GPT, Muse placeholder. Automatic fallback. **Mock mode** works with no API key.
- `backend/auth.py` — Google OAuth flow. Tokens stay in backend only, encrypted at rest (Fernet if `TOKEN_ENCRYPTION_KEY` set).
- `backend/gmail.py`, `backend/drive.py` — read/draft helpers using stored token.
- `backend/guardrail.py` — draft-first: every external action becomes a draft + approval card + deterministic SHA-256 hash of canonical JSON payload. Nothing sends without approval.
- `backend/jobs.py` — job skill: search placeholder, JD check, tailored draft application, approval, tracker.
- `backend/music.py` — MusicGen/AudioCraft API wrapper. Mock mode returns a demo tone URL placeholder; set `MUSIC_API_URL` for a real model service.
- `backend/database.py` — SQLite by default, Postgres-ready via `DATABASE_URL`.

## Quick start (local)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill values, never commit .env
uvicorn main:app --reload --port 8000
```
Open `frontend/index.html` in browser, or:
```bash
cd frontend && python -m http.server 5500
```
Set backend URL in `frontend/config.js` (`http://localhost:8000` local, your Render URL online).

## Deploy
1. **Backend on Render:** New Web Service -> connect GitHub repo -> root `backend` -> build `pip install -r requirements.txt` -> start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Add env vars from `.env.example`. `render.yaml` is included.
2. **Frontend on GitHub Pages:** push repo, Settings -> Pages -> deploy from branch, folder `/frontend` (or copy frontend files to repo root / `docs`). Update `frontend/config.js` with Render backend URL.
3. **Google OAuth:** Google Cloud Console -> OAuth client (Web) -> redirect URI `https://YOUR-BACKEND/auth/google/callback`. Put client id/secret only in backend env vars.

## Environment variables
See `backend/.env.example`. No real secrets in code. Never put API keys in frontend.

## How approval works
1. Agent creates draft (email/job/post).
2. Backend hashes exact payload: `sha256(canonical_json)`.
3. Frontend `ZevuApprovalCard` shows payload + hash.
4. User taps Approve -> backend verifies hash matches -> only then executes.
5. If payload changes, hash changes and old approval fails.

## How music works
User prompt -> `POST /music/generate` -> backend calls MusicGen/AudioCraft service (`MUSIC_API_URL`) -> returns audio URL -> frontend `<audio>` player plays it. Mock mode returns a sample tone so UI can be tested.

## Tests
```bash
cd backend && python -m pytest tests -q
```

## Security notes
- Passwords never in chat, code, or frontend.
- OAuth tokens only in backend, encrypted at rest.
- Approval required before sending email, applying to jobs, or posting.
- Rotate any key that was ever shared publicly.

## Roadmap
Voice, WhatsApp channel, calendar, file upload + PDF reading, embeddings memory search, mobile app (React Native).
