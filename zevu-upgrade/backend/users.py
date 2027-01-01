"""Zevu Phase 2 — Login per user, private data scoping.

Passwords are NEVER stored plain. Only a salted SHA-256 hash is kept here
for the demo; production should use Google OAuth (auth.py) or a proper
auth service. Never send passwords in chat, never put them in GitHub.
"""
import hashlib, hmac, secrets, uuid

def _hash(password: str, salt: str) -> str:
    return hashlib.sha256((salt + ":" + password).encode()).hexdigest()

class UserStore:
    def __init__(self):
        self.users = {}    # email -> dict
        self.sessions = {} # token -> user_id

    def register(self, name, email, password):
        email = email.strip().lower()
        if email in self.users:
            raise ValueError("email already registered")
        if len(password) < 8:
            raise ValueError("password must be 8+ characters")
        salt = secrets.token_hex(16)
        user = {"id": str(uuid.uuid4()), "name": name, "email": email,
                "salt": salt, "password_hash": _hash(password, salt), "plan": "free"}
        self.users[email] = user
        return {"id": user["id"], "name": name, "email": email, "plan": "free"}

    def login(self, email, password):
        user = self.users.get(email.strip().lower())
        if not user or not hmac.compare_digest(_hash(password, user["salt"]), user["password_hash"]):
            raise ValueError("wrong email or password")
        token = secrets.token_urlsafe(32)
        self.sessions[token] = user["id"]
        return {"token": token, "user_id": user["id"], "name": user["name"]}

    def user_for_token(self, token):
        return self.sessions.get(token)

    def owns(self, token, user_id):
        """Private data rule: a token may only touch its own user_id."""
        return self.user_for_token(token) == user_id

store = UserStore()

try:
    from fastapi import APIRouter, HTTPException
    from pydantic import BaseModel
    router = APIRouter(prefix="/users", tags=["users"])
    class RegisterIn(BaseModel):
        name: str; email: str; password: str
    class LoginIn(BaseModel):
        email: str; password: str
    @router.post("/register")
    def register(d: RegisterIn):
        try: return store.register(d.name, d.email, d.password)
        except ValueError as e: raise HTTPException(400, str(e))
    @router.post("/login")
    def login(d: LoginIn):
        try: return store.login(d.email, d.password)
        except ValueError as e: raise HTTPException(401, str(e))
except Exception:
    router = None
