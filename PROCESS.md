# Zevu AI — Overall Process

Live: https://shiva9555.github.io/zevu-ai/
Backend: https://zevu-ai.onrender.com/health
GitHub: https://github.com/Shiva9555/zevu-ai
Pricing: ₹199/month · ₹499/3 months · ₹899/6 months · ₹1,499/year

## Step 1–10 Status (Overall ~85% — code almost complete, keys/money pending)

Honest ga: code tho cheyyagaligindi almost anni chesam. 100% avvadaniki
Gemini key paste, OAuth app keys, Razorpay keys, Play $25, Apple $99/year
kavali — avi code tho ravu, Siva accounts/money nunchi ravali.

| Step | Work | Status |
|---|---|---|
| 1. App (90%) | Flutter login/chat/settings/pricing/connectors/jobs screens + web Muse format | ✅ Code complete (build/store pending) |
| 2. Backend (90%) | Auth, memory, jobs, approvals, proof, payments, account delete | ✅ Live on Render, tests pass |
| 3. AI (90%) | Gemini live via backend; Claude/ChatGPT model routing + connect-key UI | ✅ Gemini aiConfigured:true; Claude/ChatGPT keys pending |
| 4. Voice/Image (90%) | Mic voice + auto speak, read reply, inline image create/download | ✅ Web lo done |
| 5. Browser Agent (85%) | LinkedIn/Instagram/job draft + approval + official open + proof log | ⚠️ Direct submit ki logged-in browser worker pending — fake submit cheyyadu |
| 6. Connectors (75%) | OAuth start/callback/state/token-encrypt: Gmail, Drive, Calendar, Instagram, LinkedIn, WhatsApp, GitHub | ⚠️ Provider app keys pending (not_configured honest) |
| 7. MCP Tools (90%) | 14 MCP tools: jobs, proof, connectors, plans, memory, drafts, health | ✅ Done, test pass |
| 8. Approval (95%) | Submit mundu user ok, reject = nothing submitted | ✅ Done |
| 9. Payment (80%) | Razorpay order + Checkout UI + verify + webhook + plan upgrade | ⚠️ Razorpay keys pending — money move avvadu |
| 10. Publish (55%) | Listing copy, screenshot captions, data-safety draft, privacy, checklist | ❌ Play $25 + Apple $99/year + signed build pending |

## Tests
- `npm test` — 11 backend tests pass (auth, connectors OAuth state,
  encrypted tokens, agent queue/approval/proof, payments signature, MCP,
  account delete). No real keys used.

## Blockers (Siva action / money)
1. ✅ Gemini key connected (aiConfigured:true). Claude/ChatGPT kavali ante CLAUDE_API_KEY / OPENAI_API_KEY Render lo
2. OAuth apps create chesi keys Render lo: Google, Meta, LinkedIn, WhatsApp, GitHub
   + CONNECTOR_STATE_SECRET, TOKEN_ENCRYPTION_KEY random strings
3. Razorpay account keys + webhook secret Render lo
4. Browser worker service (logged-in browser) → BROWSER_WORKER_URL
5. Play Console $25 one-time, Apple Developer $99/year, signed AAB/IPA build

## Next Actions
**Siva:** OAuth/Razorpay keys → Play/Apple money (Claude/ChatGPT keys optional)
**Jaddo:** Keys vachaka live verify (health, real AI, connector connect,
payment test mode, agent job proof), Flutter build, store submit help
