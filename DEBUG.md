# Zevu AI — Debug Guide

Live: https://shiva9555.github.io/zevu-ai/ · Cache version: v31 (hard refresh once after deploy)

## 1. One-command DevTools diagnostic

Paste in Chrome DevTools Console on the live page:

```js
(() => { const p = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return localStorage.getItem(k); } }; const d = document.getElementById("zevu-approvals-drawer"); const s = d ? getComputedStyle(d) : null; console.log({ workerUrl: window.ZEVU_WORKER_URL || null, activeModel: localStorage.getItem("zevu_active_model_v1"), googleConnected: localStorage.getItem("zevu_google_connected_v1"), tasks: p("zevu_tasks_v1") || [], approvals: p("zevu_approvals_v1") || [], pinnedChats: p("zevu_pinned_chats_v1") || [], goalsTasksEl: Boolean(document.querySelector("[data-goals-tasks]")), drawerFound: Boolean(d), drawerAriaHidden: d?.getAttribute("aria-hidden") ?? null, drawerTransform: s?.transform ?? null, drawerZIndex: s?.zIndex ?? null }); })();
```

- `drawerFound: false` before first open is normal — the drawer is created lazily by `ensureDrawer()`; open Settings → Approvals Log once, then re-run.
- Drawer open = `aria-hidden="false"` + transform `translateX(0)`; closed = `aria-hidden="true"` + `translateX(100%)`. Escape / × closes it.
- `goalsTasksEl` is true only after the Goals view has rendered (`renderGoals()` runs on Goals tab click and at boot).

## 2. Worker CORS / 401 / 400

```bash
WORKER="https://zevu-ai-router.<your-subdomain>.workers.dev"
ORIGIN="https://shiva9555.github.io"

# CORS preflight — expect 204/200 + Access-Control-Allow-Origin: https://shiva9555.github.io
curl -i -sS -X OPTIONS "$WORKER" \
  -H "Origin: $ORIGIN" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type, Authorization"

# Streaming POST — expect Content-Type: text/event-stream, data: lines, then [DONE]
curl -i -N -sS -X POST "$WORKER" \
  -H "Origin: $ORIGIN" \
  -H "Content-Type: application/json" \
  -d '{"model":"zevu-spark","messages":[{"role":"user","content":"ping"}]}' | head -n 25
```

- 403 on POST = Origin not in `ALLOWED_ORIGINS` (see `cloudflare/wrangler.toml`).
- 400 on `/oauth/google/exchange` = `redirectUri` must be exactly `https://shiva9555.github.io/zevu-ai/oauth-callback.html`, and `codeVerifier` is single-use.
- 401 / upstream error = check secrets with `npx wrangler secret list` (GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET), then redeploy.
- No Worker deployed yet? The live app falls back to the Render backend (`https://zevu-ai-backend.onrender.com/chat`) automatically — chat still works.

## 3. Goals tab stays empty

- Check storage shape: `JSON.parse(localStorage.getItem("zevu_tasks_v1"))` must be an array of `{id, title, priority, due, done, status, createdAt}`.
- Tasks render into `[data-goals-tasks]` inside the Goals view; the sidebar badge counts open (not-done) tasks.
- Add via ✓ Take Task, a `zevu-task` block in a reply, or + Save to Goals on any assistant reply — then reload and confirm the task + badge persist.
- Still empty? Hard refresh (stale cached JS), and confirm no second renderer overwrote the container (Settings → Reset test data clears tasks/approvals on purpose).

## 4. Approvals drawer not opening / empty

- First trigger a record: 💼 Apply Job, G Connect Google, or 🌐 Browse → Approve/Cancel. Records land in `zevu_approvals_v1`.
- Open via Settings → Approvals Log (`#zevu-open-approvals`); Clear empties the log, × / Escape closes.
- If the button does nothing, check the console for JS errors and confirm `zevu-boot.js?v=31` loaded once (Network tab).

## Honest pending

- Cloudflare Worker not deployed yet (needs your Cloudflare account + secrets).
- Google connect needs `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in Render (or Worker) + the redirect URI above in Google Cloud Console.
- Direct job submit / social posting need platform tokens; draft → approve → ready payload works now, never fake-submitted.
