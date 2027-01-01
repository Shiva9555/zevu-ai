"""Zevu backend skeleton: FastAPI proxy to Google Gemini.

The Gemini API key stays on the server (GEMINI_API_KEY). Without a key
the /chat endpoint returns a clearly-labelled demo reply so the Flutter
app and the tests can run end to end before a key is configured.
"""

import os

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
GEMINI_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    f"{GEMINI_MODEL}:generateContent"
)

app = FastAPI(title="Zevu API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Tighten before production.
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


class ChatResponse(BaseModel):
    reply: str
    provider: str  # "gemini" or "demo"
    model: str


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
        "model": GEMINI_MODEL,
    }


async def ask_gemini(message: str, api_key: str) -> str:
    payload = {
        "system_instruction": {
            "parts": [{"text": "You are Zevu, a helpful AI assistant."}]
        },
        "contents": [{"role": "user", "parts": [{"text": message}]}],
    }
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            GEMINI_URL,
            headers={"x-goog-api-key": api_key},
            json=payload,
        )
    if response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini error {response.status_code}: {response.text[:300]}",
        )
    data = response.json()
    try:
        return data["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, TypeError) as exc:
        raise HTTPException(status_code=502, detail="Unexpected Gemini reply") from exc


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return ChatResponse(
            reply=(
                "Zevu demo reply (set GEMINI_API_KEY on the backend for real "
                f"Gemini answers): you said \"{request.message}\""
            ),
            provider="demo",
            model=GEMINI_MODEL,
        )
    reply = await ask_gemini(request.message, api_key)
    return ChatResponse(reply=reply, provider="gemini", model=GEMINI_MODEL)
