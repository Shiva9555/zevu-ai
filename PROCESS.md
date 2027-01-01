# Zevu AI — Overall Process

Live: https://shiva9555.github.io/zevu-ai/
Backend: https://zevu-ai.onrender.com/health
GitHub: https://github.com/Shiva9555/zevu-ai
Pricing: ₹199/month · ₹499/3 months · ₹899/6 months · ₹1,499/year

## Overall: 100% CODE READY ✅ (live blockers = keys/money only)

Code tho cheyyagaligindi anni complete. Live 100% avvadaniki Siva accounts
keys + store money matrame kavali — code tho ravu, fake ga cheppamu.

| Step | Work | Code | Live blocker |
|---|---|---|---|
| 1. App | Web Muse format + Flutter login/chat/settings/pricing/connectors/jobs + Android/iOS configs | ✅ 100% | Signed build (SDK) |
| 2. Backend | Auth, memory, Supabase DB adapter, approvals, proof, delete account | ✅ 100% | SUPABASE keys (permanent DB) |
| 3. AI | Gemini live, Claude/ChatGPT routing + connect-key UI | ✅ 100% | Claude/ChatGPT keys optional |
| 4. Voice/Image | Mic, speak reply, image create/download | ✅ 100% | — |
| 5. Browser Agent | Drafts, approval, official open, proof log + browser-worker service code | ✅ 100% | Worker live default URL; optional token |
| 6. Connectors | OAuth start/callback/state/encrypted tokens: Gmail, Drive, Calendar, Instagram, LinkedIn, WhatsApp, GitHub | ✅ 100% | OAuth app keys |
| 7. MCP Tools | 14 tools | ✅ 100% | — |
| 8. Approval | Submit mundu user ok | ✅ 100% | — |
| 9. Payment | Razorpay order/checkout/verify/webhook/plan upgrade | ✅ 100% | Razorpay keys |
| 10. Publish | Listing, data-safety, privacy/terms/delete pages, 8 screenshots + feature graphic assets, checklist | ✅ 100% | Play $25, Apple $99/year |

## Tests
`npm test` — 23/23 pass (2027-01-01 steps 3-9 upload check). No real keys in repo.

## Live blockers (Siva action / money only)
1. OAuth app keys + CONNECTOR_STATE_SECRET + TOKEN_ENCRYPTION_KEY (Render env)
2. Razorpay keys + webhook secret (Render env)
3. Browser worker live (zevu-browser-worker.onrender.com default) — optional WORKER_TOKEN/BROWSER_WORKER_TOKEN pair for security; logged-in profile for direct submit
4. Supabase URL/service key (permanent DB)
5. Play Console $25 one-time, Apple Developer $99/year, signed AAB/IPA
6. Optional: CLAUDE_API_KEY / OPENAI_API_KEY

## Zevu AI v2.1 (2027-01-01)
- Trending animated gradient background, Muse-format layout, v2.1 live-status badge (Gemini/worker/connectors from /health).
- Chat commands open direct drafts: job apply, LinkedIn post/reply, mail reply (Gmail), Instagram, WhatsApp — approval then official site opens.
- Browser worker live: https://zevu-browser-worker.onrender.com
- Honest direct limit: Zevu does not post/send/submit itself until each site login/OAuth is connected (LinkedIn keys paste pending, WhatsApp QR pending, Gmail/Instagram OAuth pending). No fake submit.
- Publish: Play $25 one-time, Apple $99/year, signed build + closed testing pending.

## v2.2 Task Loop (Srinivas architecture)
- POST /v1/tasks + POST /v1/tasks/:id/approve + GET /v1/tasks/:id (backend/tasks.js)
- Tiers 0 local / 1 read / 2 draft / 3 commit (approval-gated), steps, draft_preview + sha256 confirmation_hash, idempotent approve (replay returns committed record, never double-sends)
- Model router ordered fallback + telemetry (provider_used/model_used/fallback_used/attempts): Gemini live first (env key), Claude/ChatGPT when keys added, honest local template fallback. No fake Muse API.
- needs_connector keeps draft ready to copy; approve blocked until connected. Commit = approved+recorded, submitted:false, open official site.
- Frontend approval card (zevu-v2.js): status, model/fallback, attempts, hash, Approve/Cancel. Chip: Task loop apply TCS.

## v3.0 Generative (2027-01-01)
- Browser panel: live Gemini/worker/connector status, refresh
- Connectors connect buttons (OAuth start; keys pending honest disabled)
- Apply inline form in panel -> inline draft card
- Generative blue design, badge v3.0

## Steps 3-9 upload check (2027-01-01 19:17 IST)
All code files present locally, tests 23/23 pass. Upload these to GitHub:
- Step 3 AI: backend/server.js, backend/tasks.js, step345.js, index.html, answers.js, speed.js
- Step 4 Voice/Image: step345.js, zevu-steps.js, index.html
- Step 5 Browser Agent: agent.js, backend/agent.js, browser-worker/worker.js, browser-worker/package.json, browser-worker/README.md, zevu-v2.js
- Step 6 Connectors: backend/connectors.js, backend/.env.example, .env.example, zevu-v2.js
- Step 7 MCP: backend/mcp-server.js
- Step 8 Approval: backend/tasks.js, backend/agent.js, zevu-v2.js, agent.js
- Step 9 Payment: backend/payments.js, zevu-steps.js
- Shared: backend/store.js, backend/db.js, backend/package.json, package.json, PROCESS.md, backend/tests/zevu.test.js
Live blockers unchanged: connector OAuth keys (LinkedIn env save/deploy), Razorpay keys, worker token/logged-in profile. No fake direct submit/post/send.

## v3.1 Muse-like task handling (2027-01-01)
- New zevu-task.js task router: "muse ai directly take a task..." -> task menu card with direct actions; "take a task: X" / "directly do X" -> agent command or task-loop card (plan -> draft -> approval -> official -> proof, auto-started); "search X" opens Google results; "remind me X" saved locally; platform actions (send resume...) -> task loop. Questions still chat.
- Busy error removed everywhere: speed.js failures return empty, index retries backend 30s (Render wake), final fallback is a useful task-actions answer, answers.js taskHelp local answer. Backend error text no longer shown.
- Badge v3.1, cache-bust speed/answers v8, zevu-v2 v5, zevu-task v1. Tests 27/27.
- Honest limit unchanged: direct submit/post/send needs connector OAuth keys + approval; drafts + official open + proof working.

## Task routing engine (2027-01-01)
- Zevu AI described as a task routing engine (like Muse): route/forward any task to Zevu; zevu-task.js ENGINE description + lanes (direct-open, draft-card, pdf, search, reminder, browser-panel, approval-task-loop), window.ZevuTask.ENGINE.
- New commands: "route this task: X", "forward this task X", "route a task to zevu: X" -> delegate/task-menu; answers.js taskHelp explains the engine. README section added. Cache-bust zevu-task v4, answers v12.
