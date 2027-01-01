"""Zevu Phase 2 — Voice: talk and listen.

Easiest real voice is in the browser: frontend/features.js uses the
Web Speech API (speech recognition + speech synthesis) — no key needed.
This backend file is the config/status endpoint and the place to plug a
server speech API later (key in Render env only).
"""

VOICE_CONFIG = {"browser_speech": True, "language": "en-IN",
                "server_speech": False,
                "note": "Use the mic button in the app. Chrome/Edge support it best."}

def status() -> dict:
    return dict(VOICE_CONFIG)

try:
    from fastapi import APIRouter
    router = APIRouter(prefix="/voice", tags=["voice"])
    @router.get("/status")
    def voice_status(): return status()
except Exception:
    router = None
