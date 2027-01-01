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
import asyncio, hashlib, hmac, os, re, time
from fastapi import APIRouter, BackgroundTasks, Request
from fastapi.responses import PlainTextResponse, JSONResponse

_seen_ids = {}  # message id -> True, only AFTER a successful send
# Safe diagnostic: counts/stage/Graph error codes only. Never secrets,
# phone numbers, or message content. Resets on each deploy/restart.
_diag = {"received": 0, "sent": 0, "failed": 0, "deduped": 0,
         "no_message": 0, "last_at": None, "last_stage": None,
         "last_graph_status": None, "last_error_code": None,
         "last_error_subcode": None, "last_reply_ok": None}

def _mark(stage, **kw):
    _diag["last_at"] = int(time.time()); _diag["last_stage"] = stage
    _diag.update(kw)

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
    # Strip paste slips (spaces/newlines) that silently break auth.
    token = (os.getenv("WHATSAPP_ACCESS_TOKEN") or "").strip()
    # Metadata id is authoritative: reply from the number the user messaged.
    pid = re.sub(r"\D", "", str(phone_number_id or
                                 os.getenv("WHATSAPP_PHONE_NUMBER_ID") or ""))
    to = re.sub(r"\D", "", str(to or ""))
    if not token or not pid or not to:
        return {"sent": False, "reason": "token_or_phone_id_missing"}
    import httpx
    version = (os.getenv("WHATSAPP_GRAPH_VERSION") or "v25.0").strip()
    url = f"https://graph.facebook.com/{version}/{pid}/messages"
    payload = {"messaging_product": "whatsapp", "recipient_type": "individual",
               "to": to, "type": "text", "text": {"preview_url": True, "body": body}}
    last = {"sent": False, "reason": "graph_request_failed"}
    for attempt in range(2):  # one retry on transient Graph/network failure
        try:
            async with httpx.AsyncClient(timeout=20) as c:
                r = await c.post(url, json=payload,
                                 headers={"Authorization": f"Bearer {token}"})
            err = {}
            try:
                err = (r.json() or {}).get("error") or {}
            except Exception:
                pass
            last = {"sent": r.status_code < 300, "status": r.status_code,
                    "error_code": err.get("code"),
                    "error_subcode": err.get("error_subcode")}
            if last["sent"] or not (r.status_code == 429 or r.status_code >= 500):
                return last
        except Exception:
            last = {"sent": False, "reason": "graph_request_failed"}
        if attempt == 0:
            await asyncio.sleep(1)
    return last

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
        seen_any = False
        for entry in payload.get("entry") or []:
            for change in entry.get("changes") or []:
                value = change.get("value") or {}
                pid = (value.get("metadata") or {}).get("phone_number_id")
                for msg in value.get("messages") or []:
                    seen_any = True
                    _diag["received"] += 1
                    mid = msg.get("id")
                    if mid and mid in _seen_ids:
                        _diag["deduped"] += 1; _mark("deduped"); continue
                    sender = msg.get("from")
                    text = ((msg.get("text") or {}).get("body") or "").strip()
                    if not sender:
                        _diag["failed"] += 1; _mark("no_sender"); continue
                    low = re.sub(r"[^a-z ]", "", text.lower()).strip()
                    if not text:
                        reply, reply_ok = "Hello bro, text message pampu, reply istha. — Zevu AI", True
                    elif low in ("hi", "hello", "hey", "hii", "hi bro", "hello bro",
                                 "hello i am interested in learning more about your business"):
                        reply, reply_ok = "Hello bro! Zevu AI here \U0001f44b Em help kavali? Jobs, code, data science — adugu, reply istha.", True
                    else:
                        try:
                            out = await asyncio.wait_for(
                                reply_fn(f"whatsapp:{sender}", text), timeout=30)
                            reply = out.get("reply") if isinstance(out, dict) else str(out)
                            reply_ok = True
                        except Exception:
                            reply, reply_ok = "Sorry bro, small error. Malli try chey. — Zevu AI", False
                    _mark("sending", last_reply_ok=reply_ok)
                    res = await _send(sender, _clean(reply), pid)
                    if res.get("sent"):
                        _diag["sent"] += 1
                        if mid:  # mark seen ONLY after success, so a Meta
                            _seen_ids[mid] = True  # redelivery can retry a
                            while len(_seen_ids) > 500:  # failed reply
                                _seen_ids.pop(next(iter(_seen_ids)))
                        _mark("sent", last_graph_status=res.get("status"),
                              last_error_code=None, last_error_subcode=None)
                    else:
                        _diag["failed"] += 1
                        _mark("send_failed", last_graph_status=res.get("status"),
                              last_error_code=res.get("error_code") or res.get("reason"),
                              last_error_subcode=res.get("error_subcode"))
        if not seen_any:  # e.g. delivery-status webhook, nothing to reply to
            _diag["no_message"] += 1; _mark("no_message")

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
                "signature_check": bool(os.getenv("WHATSAPP_APP_SECRET")),
                "last_webhook": dict(_diag)}

    return router
