"""Zevu Phase 2 — Chat streaming (Server-Sent Events).

Frontend reads /chat/stream with EventSource/fetch stream and shows
words as they arrive, like Muse. Works in mock mode with no API key:
it streams the router reply word by word.
"""
import asyncio, json

async def stream_text(text: str, delay: float = 0.02):
    """Yield SSE lines for a reply, word by word, then [DONE]."""
    for word in text.split(" "):
        yield f"data: {json.dumps({'token': word + ' '})}\n\n"
        if delay:
            await asyncio.sleep(delay)
    yield "data: [DONE]\n\n"

async def stream_chat(message: str, memory_text: str = ""):
    try:
        from router import route_chat
        result = await route_chat(message, memory_text)
        reply = result.get("reply", "")
    except Exception:
        reply = f"You said: {message}. (mock streaming reply — add an AI API key in Render env for real replies)"
    async for line in stream_text(reply):
        yield line

try:
    from fastapi import APIRouter
    from fastapi.responses import StreamingResponse
    from pydantic import BaseModel
    router = APIRouter(tags=["streaming"])
    class StreamIn(BaseModel):
        user_id: str = "siva"; message: str
    @router.post("/chat/stream")
    async def chat_stream(d: StreamIn):
        return StreamingResponse(stream_chat(d.message), media_type="text/event-stream")
except Exception:
    router = None
