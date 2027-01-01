"""Gmail helpers. Drafts only; sending requires guardrail approval in main.py."""
import json
try:
    import httpx
except ImportError:
    httpx = None
from database import get_token
from auth import decrypt

async def access_token(user_id):
    raw = get_token(user_id)
    if not raw: raise RuntimeError("Google not connected")
    return json.loads(decrypt(raw))["access_token"]

async def list_recent(user_id, max_results=5):
    token = await access_token(user_id)
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.get("https://gmail.googleapis.com/gmail/v1/users/me/messages",
                        headers={"Authorization":f"Bearer {token}"}, params={"maxResults":max_results})
        r.raise_for_status(); return r.json()
