"""Zevu Phase 2 — Browser tool (safe wrapper).

Reads a public page's title/text. Filling forms or submitting anything
is an outside action: it must go through guardrail.py draft + approval
card first. This module never submits forms by itself.
Mock mode: returns a clear note when the page cannot be fetched.
"""
import re, urllib.request, urllib.parse, ipaddress, socket

def fetch_page(url: str, timeout: int = 10) -> dict:
    if not url.startswith(("http://", "https://")):
        raise ValueError("only http/https URLs")
    host = urllib.parse.urlparse(url).hostname or ""
    if host in ("localhost",) or host.endswith(".local"):
        raise ValueError("private host blocked")
    try:
        for info in socket.getaddrinfo(host, None):
            if ipaddress.ip_address(info[4][0]).is_private or ipaddress.ip_address(info[4][0]).is_loopback:
                raise ValueError("private host blocked")
    except ValueError: raise
    except Exception: pass
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "ZevuAI/1.0"})
        html = urllib.request.urlopen(req, timeout=timeout).read().decode("utf-8", "ignore")
    except Exception as e:
        return {"url": url, "ok": False, "note": f"could not fetch page: {e}"}
    title = re.search(r"<title[^>]*>(.*?)</title>", html, re.I | re.S)
    meta = re.search(r'<meta[^>]+(?:name|property)=["\'](?:description|og:description)["\'][^>]+content=["\']([^"\']+)', html, re.I) or re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:name|property)=["\'](?:description|og:description)["\']', html, re.I)
    body = re.sub(r"<(script|style|noscript|svg|head)[\s\S]*?</\1>", " ", html, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", body)
    import html as _h
    text = re.sub(r"\s+", " ", _h.unescape(text)).strip()[:2000]
    if meta and len(meta.group(1).strip()) > 20:
        text = _h.unescape(meta.group(1).strip()) + (" " + text if text else "")
    # Drop code-looking junk (JS globals etc.) so summary stays readable.
    text = " ".join(w for w in text.split() if not re.search(r"[{}();=]|\\u[0-9a-f]{4}", w) and len(w) < 40)[:2000]
    return {"url": url, "ok": True, "title": (title.group(1).strip() if title else ""),
            "summary": text[:500], "text_preview": text}

def make_form_draft(user_id: str, url: str, fields: dict) -> dict:
    """Form filling = draft first. Returns approval-card draft, sends nothing."""
    from guardrail import store
    return store.create("browser_form_submit",
                        {"user_id": user_id, "url": url, "fields": fields})

try:
    from fastapi import APIRouter
    from pydantic import BaseModel
    router = APIRouter(prefix="/browser", tags=["browser"])
    class FetchIn(BaseModel):
        url: str
    @router.post("/fetch")
    def fetch(d: FetchIn): return fetch_page(d.url)
except Exception:
    router = None
