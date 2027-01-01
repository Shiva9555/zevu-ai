# Zevu AI — DevTools Checklist (v30)

Open https://shiva9555.github.io/zevu-ai/ , hard refresh once, then DevTools Console (F12).

## 5-item check
1. **Version** — Console shows `zevu v30 devtools-checklist sidebar-bottom seeded-side-chats`.
2. **Sidebar footer** — `KURUVA SIVA` + `Zevu Spark · Free` fully visible, not clipped at bottom edge (also on mobile drawer).
3. **Side chats seeded** — SIDE CHATS shows rows (Welcome to Zevu AI pinned, Data Science roadmap, Apply jobs plan, Create LinkedIn post) if you had no chats; Search filters, Show more/less works, pin stays on top.
4. **Take Task → Goals** — Click ✓ Take Task, save a task, reload: task stays, Goals badge count updates. Console: `JSON.parse(localStorage.getItem('zevu_tasks_v1'))`
5. **Approvals + model** — Click Apply Job / Connect Google / Browse → Approve or Cancel → Settings → Approvals Log shows the record. Switch ⚡ model (Gemini/Claude/ChatGPT/Muse Agent), reload: choice stays. Console: `localStorage.getItem('zevu_active_model_v1')`, `JSON.parse(localStorage.getItem('zevu_approvals_v1')||'[]')`

## Honest pending (needs owner accounts)
- Google connect: add `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in Render Environment + redirect URI `https://shiva9555.github.io/zevu-ai/oauth-callback.html` in Google Cloud. Until then label honestly shows `Google: Not connected`.
- Cloudflare Worker: deploy with own account + secrets, then set Worker URL. Live chat uses Render backend meanwhile.
- Direct job submit / social posting: needs platform tokens/browser worker; draft → approve → ready works, nothing fake-sent.
