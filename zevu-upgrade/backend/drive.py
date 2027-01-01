"""Drive read helpers using backend-stored OAuth token."""
try:
    import httpx
except ImportError:
    httpx=None
from gmail import access_token

async def list_files(user_id, page_size=10):
    token = await access_token(user_id)
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.get("https://www.googleapis.com/drive/v3/files",
                        headers={"Authorization":f"Bearer {token}"},
                        params={"pageSize":page_size,"fields":"files(id,name,mimeType,modifiedTime)"})
        r.raise_for_status(); return r.json()
