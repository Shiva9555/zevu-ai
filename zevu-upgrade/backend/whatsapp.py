"""Zevu AI — WhatsApp Business Platform webhook.

GET  /webhooks/whatsapp  Meta verification (hub.challenge)
POST /webhooks/whatsapp  Incoming messages -> Zevu reply -> Graph API send

Secrets ONLY via environment (Render Environment), never in code/chat:
  WHATSAPP_VERIFY_TOKEN      same string entered in Meta webhook setup
                             (default below so first verify works; set your
                              own in Render + Meta to change it)
  WHATSAPP_ACCESS_TOKEN      Meta access token (test or permanent)
  WHATSAPP_PHONE_NUMBER_ID   optional; else taken from webhook metadata
  WHATSAPP_APP_SECRET        optional; if set, X-Hub-Signature-256 checked
  WHATSAPP_GRAPH_VERSION     optional, default v25.0
"""
import hashlib, hmac, os, re
from fastapi import APIRouter, BackgroundTasks, Request
from fastapi.responses import PlainTextResponse, JSONResponse

_seen_ids = set()

def _verify_token():
    return (os.getenv("WHATSAPP_VERIFY_TOKEN") or "zevu-ai-verify").strip()

def _token_ok(given):
    # Forgiving match: Meta setup is typed by hand, so ignore surrounding
    # spaces, case, and underscore-vs-dash slips. Still requires the token.
    norm = lambda s: re.sub(r"[\s_]+", "-", str(s or "").strip().lower())
    return hmac.compare_digest(norm(given), norm(_verify_token()))

def _clean(text):
    text = re.sub(r"@@(VIDEO|AUDIO|PDF):[^@]+@@", "", str(text or ""))
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text)
    text = text.replace("**", "").strip()
    return (text or "Hello bro, Zevu AI here. Em help kavali?")[:4000]

async def _send(to, body, phone_number_id):
    token = os.getenv("WHATSAPP_ACCESS_TOKEN")
    pid = os.getenv("WHATSAPP_PHONE_NUMBER_ID") or phone_number_id
    if not token or not pid or not to:
        return {"sent": False, "reason": "WHATSAPP_ACCESS_TOKEN / phone id not set in Render"}
    import httpx
    version = os.getenv("WHATSAPP_GRAPH_VERSION") or "v25.0"
    url = f"https://graph.facebook.com/{version}/{pid}/messages"
    payload = {"messaging_product": "whatsapp", "recipient_type": "individual",
               "to": to, "type": "text", "text": {"preview_url": True, "body": body}}
    try:
        async with httpx.AsyncClient(timeout=20) as c:
            r = await c.post(url, json=payload,
                             headers={"Authorization": f"Bearer {token}"})
        return {"sent": r.status_code < 300, "status": r.status_code}
    except Exception:
        return {"sent": False, "reason": "graph request failed"}

def make_router(reply_fn):
    """reply_fn(user_id, message) -> awaitable dict/str (Zevu /chat logic)."""
    router = APIRouter()

    # Both with and without trailing slash: a redirect on verify makes
    # Meta report "verification failed", so never redirect here.
    @router.get("/webhooks/whatsapp")
    @router.get("/webhooks/whatsapp/")
    def verify(request: Request):
        q = request.query_params
        challenge = q.get("hub.challenge") or ""
        if challenge and _token_ok(q.get("hub.verify_token")) and \
                (q.get("hub.mode") or "subscribe") == "subscribe":
            return PlainTextResponse(challenge)
        return PlainTextResponse("verification failed", status_code=403)

    async def _handle(payload):
        for entry in payload.get("entry") or []:
            for change in entry.get("changes") or []:
                value = change.get("value") or {}
                pid = (value.get("metadata") or {}).get("phone_number_id")
                for msg in value.get("messages") or []:
                    mid = msg.get("id")
                    if mid and mid in _seen_ids:
                        continue
                    if mid:
                        _seen_ids.add(mid)
                        if len(_seen_ids) > 500:
                            _seen_ids.clear()
                    sender = msg.get("from")
                    text = ((msg.get("text") or {}).get("body") or "").strip()
                    if not sender:
                        continue
                    if not text:
                        await _send(sender, "Hello bro, text message pampu, reply istha. — Zevu AI", pid)
                        continue
                    try:
                        out = await reply_fn(f"whatsapp:{sender}", text)
                        reply = out.get("reply") if isinstance(out, dict) else str(out)
                    except Exception:
                        reply = "Sorry bro, small error. Malli try chey. — Zevu AI"
                    await _send(sender, _clean(reply), pid)

    @router.post("/webhooks/whatsapp")
    @router.post("/webhooks/whatsapp/")
    async def incoming(request: Request, background: BackgroundTasks):
        raw = await request.body()
        secret = os.getenv("WHATSAPP_APP_SECRET")
        if secret:
            sig = request.headers.get("x-hub-signature-256") or ""
            expected = "sha256=" + hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
            if not hmac.compare_digest(sig, expected):
                return JSONResponse({"ok": False}, status_code=403)
        try:
            payload = await request.json()
        except Exception:
            return JSONResponse({"ok": True})
        background.add_task(_handle, payload)
        return {"ok": True}

    @router.get("/webhooks/whatsapp/status")
    def status():
        return {"webhook": "/webhooks/whatsapp",
                "verify_token_set": bool(os.getenv("WHATSAPP_VERIFY_TOKEN")),
                "access_token_set": bool(os.getenv("WHATSAPP_ACCESS_TOKEN")),
                "phone_number_id_set": bool(os.getenv("WHATSAPP_PHONE_NUMBER_ID")),
                "signature_check": bool(os.getenv("WHATSAPP_APP_SECRET"))}

    return router
