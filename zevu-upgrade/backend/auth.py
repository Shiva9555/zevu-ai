"""Google OAuth. Tokens live only in backend, encrypted at rest when key is set."""
import os, json, urllib.parse
try:
    import httpx
except ImportError:
    httpx = None
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import RedirectResponse
from database import save_token, get_token

router = APIRouter(prefix="/auth/google", tags=["auth"])
SCOPES = "openid email profile https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.compose https://www.googleapis.com/auth/drive.readonly"

def encrypt(text: str) -> str:
    key = os.getenv("TOKEN_ENCRYPTION_KEY")
    if not key:
        # TODO(production): set TOKEN_ENCRYPTION_KEY (Fernet key). Plaintext fallback is for local dev only.
        return text
    from cryptography.fernet import Fernet
    return Fernet(key.encode()).encrypt(text.encode()).decode()

def decrypt(text: str) -> str:
    key = os.getenv("TOKEN_ENCRYPTION_KEY")
    if not key: return text
    from cryptography.fernet import Fernet
    return Fernet(key.encode()).decrypt(text.encode()).decode()

@router.get("/start")
@router.get("/login")
def login(user_id: str = "siva"):
    cid = os.getenv("GOOGLE_CLIENT_ID")
    if not cid: raise HTTPException(500, "GOOGLE_CLIENT_ID not set in backend env")
    params = {"client_id":cid,"redirect_uri":os.getenv("GOOGLE_REDIRECT_URI","http://localhost:8000/auth/google/callback"),
              "response_type":"code","scope":SCOPES,"access_type":"offline","prompt":"consent","state":user_id}
    return RedirectResponse("https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode(params))

@router.get("/callback")
async def callback(code: str, state: str = "siva"):
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.post("https://oauth2.googleapis.com/token", data={
            "code":code,"client_id":os.getenv("GOOGLE_CLIENT_ID"),"client_secret":os.getenv("GOOGLE_CLIENT_SECRET"),
            "redirect_uri":os.getenv("GOOGLE_REDIRECT_URI","http://localhost:8000/auth/google/callback"),
            "grant_type":"authorization_code"})
        r.raise_for_status(); tokens = r.json()
    # Store encrypted; NEVER return tokens to frontend.
    save_token(state, "google", encrypt(json.dumps(tokens)))
    return RedirectResponse(os.getenv("FRONTEND_URL","https://shiva9555.github.io/zevu-ai") + "/?connected=google")

PKCE_REDIRECT = "https://shiva9555.github.io/zevu-ai/oauth-callback.html"

@router.post("/exchange")
async def exchange(request: Request):
    """PKCE code exchange. Client secret stays server-side; tokens never returned."""
    body = await request.json()
    code, verifier = body.get("code"), body.get("code_verifier")
    redirect_uri = body.get("redirect_uri") or PKCE_REDIRECT
    if redirect_uri != PKCE_REDIRECT:
        raise HTTPException(400, "redirect_uri not allowed")
    if not code or not verifier:
        raise HTTPException(400, "code and code_verifier required")
    if not (os.getenv("GOOGLE_CLIENT_ID") and os.getenv("GOOGLE_CLIENT_SECRET")):
        raise HTTPException(503, "Google not configured in Render Environment")
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.post("https://oauth2.googleapis.com/token", data={
            "code": code, "code_verifier": verifier,
            "client_id": os.getenv("GOOGLE_CLIENT_ID"),
            "client_secret": os.getenv("GOOGLE_CLIENT_SECRET"),
            "redirect_uri": redirect_uri, "grant_type": "authorization_code"})
        if r.status_code != 200:
            raise HTTPException(502, "Google token exchange failed")
        tokens = r.json()
    save_token("siva", "google", encrypt(json.dumps(tokens)))
    return {"provider": "google", "connected": True}

@router.get("/status")
def status(user_id: str = "siva"):
    # Safe status only: client_id is public; never return tokens/secrets.
    try: connected = bool(get_token(user_id))
    except Exception: connected = False
    cid = os.getenv("GOOGLE_CLIENT_ID")
    return {"provider":"google","configured":bool(cid and os.getenv("GOOGLE_CLIENT_SECRET")),
            "connected":connected,"start_url":"/auth/google/start",
            "client_id":cid or None,"pkce_redirect_uri":PKCE_REDIRECT}
