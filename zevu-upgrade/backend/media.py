"""Zevu Phase 2 — Image / video generation skills (router pattern).

Same pattern as music.py: prompt -> provider API -> file URL -> UI player.
Set IMAGE_API_URL / VIDEO_API_URL + keys in Render env for real generation.
Mock mode returns a clear placeholder result, generates nothing fake.
"""
import os

def generate_image(prompt: str) -> dict:
    if not os.getenv("IMAGE_API_URL"):
        return {"ok": False, "kind": "image", "prompt": prompt,
                "note": "Mock mode: set IMAGE_API_URL and key in Render env for real image generation."}
    return {"ok": False, "kind": "image", "prompt": prompt,
            "note": "Provider URL set — plug the provider request here (key from env only)."}

def generate_video(prompt: str, seconds: int = 5) -> dict:
    if not os.getenv("VIDEO_API_URL"):
        return {"ok": False, "kind": "video", "prompt": prompt, "seconds": seconds,
                "note": "Mock mode: set VIDEO_API_URL and key in Render env for real video generation."}
    return {"ok": False, "kind": "video", "prompt": prompt, "seconds": seconds,
            "note": "Provider URL set — plug the provider request here (key from env only)."}

try:
    from fastapi import APIRouter
    from pydantic import BaseModel
    router = APIRouter(prefix="/media", tags=["media"])
    class MediaIn(BaseModel):
        prompt: str; seconds: int = 5
    @router.post("/image")
    def image(d: MediaIn): return generate_image(d.prompt)
    @router.post("/video")
    def video(d: MediaIn): return generate_video(d.prompt, d.seconds)
except Exception:
    router = None
