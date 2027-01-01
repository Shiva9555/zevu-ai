# Zevu AI Final QA (v27)
Live: https://shiva9555.github.io/zevu-ai/  Backend: https://zevu-ai-backend.onrender.com/health
## Wiring
- `zevu-boot.js` loaded once (module, `__zevuBootLoaded` guard, no duplicate listeners).
- Goals view renders tasks in `[data-goals-tasks]` from `zevu_tasks_v1`; badge = open count.
- Approvals in `zevu_approvals_v1`; drawer Escape/× closes. Model in `zevu_active_model_v1`.
## 60-second check
1. Hard refresh. Sidebar profile unclipped, one model selector in composer.
2. ✓ Take Task -> save -> Goals badge +1, checklist shows task; toggle/delete; reload persists.
3. + Save to Goals on a reply -> task appears in Goals.
4. Apply Job / Connect Google / Browse -> approval card; Approve/Cancel logs in Approvals History.
5. Switch model (Spark/Gemini/Claude/ChatGPT/Muse Agent), send "What is data science?" detailed reply.
6. DevTools offline -> banner shows, tasks/approvals still save; online hides it.
## Honest pending (needs user accounts/tokens)
- Google OAuth: add GOOGLE_CLIENT_ID/SECRET in Render + redirect https://shiva9555.github.io/zevu-ai/oauth-callback.html in Google Cloud.
- Cloudflare Worker: deploy with own account + secrets, then set Worker URL; until then Render backend is live path.
- Direct job submit / social post need platform tokens; draft->approve->ready only, never fake sent.
