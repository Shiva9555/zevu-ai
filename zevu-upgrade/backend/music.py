"""Music AI: MusicGen/AudioCraft wrapper. Mock mode for UI testing."""
import os
try:
    import httpx
except ImportError:
    httpx = None
from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix="/music", tags=["music"])
class MusicRequest(BaseModel):
    prompt: str
    duration: int = 15

@router.post("/generate")
async def generate(req: MusicRequest):
    url = os.getenv("MUSIC_API_URL")
    if not url:
        return {"audio_url":"https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
                "note":"Mock music (demo tone). Set MUSIC_API_URL to your MusicGen/AudioCraft service for real generation.",
                "prompt":req.prompt}
    async with httpx.AsyncClient(timeout=120) as c:
        r = await c.post(url, json={"prompt":req.prompt,"duration":req.duration})
        r.raise_for_status(); return r.json()  # expected {"audio_url": "..."}
