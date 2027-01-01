# Zevu AI Upgrade

Hi Siva. This update adds a full working backend plan for Zevu AI.
Your old design files are not changed. Nothing is deleted.

## Why error came before?

GitHub Pages is only frontend (design and pages).
It cannot run a server. So chat, Gmail, Drive and job apply cannot
really work from GitHub Pages alone. A backend server is needed.

## What is added now?

New folder: `zevu-upgrade/`

- `zevu-upgrade/frontend/` - chat design, approval card, music player
- `zevu-upgrade/backend/main.py` - FastAPI server
- `zevu-upgrade/backend/router.py` - Gemini / Claude / GPT router
  with automatic fallback if one provider fails
- `zevu-upgrade/backend/auth.py` - Google OAuth login flow.
  Tokens are stored safely in the backend only, never in frontend,
  never password
- `zevu-upgrade/backend/gmail.py` - read and draft email
- `zevu-upgrade/backend/drive.py` - read Drive files
- `zevu-upgrade/backend/guardrail.py` - draft-first safety.
  Before sending email, job application or LinkedIn post, Zevu makes
  a draft, shows an approval card, and makes a SHA-256 hash of the
  exact draft. Only after you tap Approve, it can send.
- `zevu-upgrade/backend/music.py` - Music AI (MusicGen / AudioCraft)
  text prompt to audio, with player in frontend
- `zevu-upgrade/backend/jobs.py` - autonomous job skill:
  search, check JD, draft application, approval card, then submit
- `zevu-upgrade/backend/tests/` - tests for guardrail and router
- `zevu-upgrade/README.md` - full setup guide in simple English

No API keys and no passwords are inside this code.
Mock mode works without keys for testing.

## Next steps to make it live

1. Deploy backend on Render using
   `zevu-upgrade/backend/render.yaml`
2. In Render, add environment variables from
   `zevu-upgrade/backend/.env.example`
   (AI API keys and Google OAuth details - add them only in Render,
   never in GitHub, never in chat)
3. In Google Cloud, create OAuth client and add the Render
   callback URL
4. Put the Render backend URL in
   `zevu-upgrade/frontend/config.js`
5. Test: chat, connect Gmail, approval card, music, job draft

Frontend stays on GitHub Pages. Backend runs on Render.
Together, Zevu becomes a true autonomous task companion.
