# Zevu AI — Release Check v33

Date: 2027-01-02 (Asia/Kolkata)

## Verified
- Secret scan of repository working tree: no API keys, tokens, private keys, or assigned secret literals found (pattern scan: Google/OpenAI/Anthropic/GitHub/AWS/private-key/Bearer/assigned-secret). Secrets stay in Render/Cloudflare environment only — never commit them.
- Live site https://shiva9555.github.io/zevu-ai/ loads (Zevu AI, "Let's jump in, Siva").
- Backend health https://zevu-ai-backend.onrender.com/health → `{"ok":true,"service":"zevu-ai"}`.
- Markers in `index.html`: Take Task, Apply Job, Connect Google, `zevu_tasks_v1`, `zevu_approvals_v1`, `zevu-boot.js`, KURUVA SIVA profile.
- Sidebar footer fit: `100dvh` flex column, middle nav `min-height:0` + scroll, footer pinned with `safe-area-inset-bottom` padding — Google status, KURUVA SIVA and Zevu Spark · Free inside viewport.
- Cache bumped to v33 (one-time reload + service-worker/cache clear).

## 30-second manual check
1. Hard refresh Zevu once.
2. ✓ Take Task → save → reload → task stays in Goals with badge.
3. 💼 Apply Job / G Connect Google → Approve or Cancel → Settings → Approvals Log shows entry; Clear and × work.
4. Send one message in + Message Zevu… → reply comes, no raw `zevu-task` block shown.

## Honest pending (needs owner's accounts)
- Google OAuth: add `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in Render Environment and redirect URI `https://shiva9555.github.io/zevu-ai/oauth-callback.html` in Google Cloud Console. Until then Google shows Not connected — nothing fake-connected.
- Cloudflare Worker: deploy with own account + `wrangler secret put` keys; live chat uses Render backend meanwhile.
- Direct LinkedIn/social posting and direct job submit need platform tokens/browser worker; draft → approve → ready payload works, never fake submitted/posted.
- Video/music are playable preview/sample, not true Veo/MusicGen generation.
