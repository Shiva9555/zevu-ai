# Zevu AI pre-launch checklist
- [ ] Google Cloud Console: Authorized Redirect URI
      `https://shiva9555.github.io/zevu-ai/oauth-callback.html`
- [ ] Render backend env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
      `GOOGLE_REDIRECT_URI=https://shiva9555.github.io/zevu-ai/oauth-callback.html`
      (live exchange route: `/auth/google/exchange`)
- [ ] OR Cloudflare Worker secrets: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
      (+ optional KV binding `ZEVU_TOKENS`); route `POST /oauth/google/exchange`;
      `ALLOWED_ORIGINS` locked to `https://shiva9555.github.io`
- [x] Duplicate top-left model selector hidden; composer selector only
- [x] Sidebar flex column, `height:100dvh`, history scrolls, profile unclipped
- [x] PKCE verifier/state in sessionStorage only; secret server-side only
- [x] Approval cards: Apply Job / Connect Google / Browse (`zevu_approvals_v1`)
- [ ] LinkedIn/social direct-send tokens in Render env (draft→approve→ready now)
- [ ] Plus payment checkout (Free vs Plus modal exists, payment not connected)
