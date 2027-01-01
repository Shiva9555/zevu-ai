"""Async AI router with pluggable adapters + automatic fallback. Mock mode needs no keys."""
import os
try:
    import httpx
except ImportError:
    httpx = None

SYSTEM = "You are Zevu AI, Kuruva Siva's personal agent. Reply in simple English. Be accurate. External actions need approval first."

class Provider:
    name = "base"
    async def complete(self, message: str, memory: str = "") -> str:
        raise NotImplementedError

class MockProvider(Provider):
    name = "mock"
    async def complete(self, message, memory=""):
        m = message.lower()
        if "python" in m and "definition" in m:
            return "Python is a simple, powerful programming language used for data science, AI, automation and web apps."
        if "sql" in m and "definition" in m:
            return "SQL is the language used to ask questions from databases: SELECT, JOIN, GROUP BY and more."
        if "self introduction" in m or "introduce" in m:
            return ("Good morning, I am Kuruva Siva. I completed B.Tech CSE in Data Science in 2026. "
                    "I scored NASSCOM Gold in Data Science and AI. My skills are Python, SQL, machine learning and AI agents. "
                    "I am an immediate joiner and ready to relocate.")
        return f"Mock Zevu reply (add an API key for real AI): You said: {message}"

class GeminiProvider(Provider):
    name = "gemini"
    async def complete(self, message, memory=""):
        key = os.getenv("GEMINI_API_KEY")
        if not key: raise RuntimeError("no GEMINI_API_KEY")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={key}"
        async with httpx.AsyncClient(timeout=30) as c:
            r = await c.post(url, json={"contents":[{"parts":[{"text": SYSTEM+"\nMemory:"+memory+"\nUser:"+message}]}]})
            r.raise_for_status()
            return r.json()["candidates"][0]["content"]["parts"][0]["text"]

class ClaudeProvider(Provider):
    name = "claude"
    async def complete(self, message, memory=""):
        key = os.getenv("ANTHROPIC_API_KEY")
        if not key: raise RuntimeError("no ANTHROPIC_API_KEY")
        async with httpx.AsyncClient(timeout=30) as c:
            r = await c.post("https://api.anthropic.com/v1/messages",
                headers={"x-api-key":key,"anthropic-version":"2023-06-01"},
                json={"model":"claude-3-5-sonnet-latest","max_tokens":800,"system":SYSTEM,
                      "messages":[{"role":"user","content":memory+"\n"+message}]})
            r.raise_for_status()
            return r.json()["content"][0]["text"]

class OpenAIProvider(Provider):
    name = "openai"
    async def complete(self, message, memory=""):
        key = os.getenv("OPENAI_API_KEY")
        if not key: raise RuntimeError("no OPENAI_API_KEY")
        async with httpx.AsyncClient(timeout=30) as c:
            r = await c.post("https://api.openai.com/v1/chat/completions",
                headers={"Authorization":f"Bearer {key}"},
                json={"model":"gpt-4o-mini","messages":[{"role":"system","content":SYSTEM},
                      {"role":"user","content":memory+"\n"+message}]})
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"]

class MusePlaceholder(Provider):
    """Placeholder: Muse has no public agent API key flow here; keep slot for future adapter."""
    name = "muse"
    async def complete(self, message, memory=""):
        raise RuntimeError("Muse adapter not configured")

def default_providers():
    return [GeminiProvider(), ClaudeProvider(), OpenAIProvider(), MusePlaceholder(), MockProvider()]

async def route_chat(message: str, memory: str = "", providers=None) -> dict:
    errors = []
    for p in (providers or default_providers()):
        try:
            reply = await p.complete(message, memory)
            return {"reply": reply, "provider": p.name, "errors": errors}
        except Exception as e:
            errors.append(f"{p.name}: {e}")
    raise RuntimeError("all providers failed: " + "; ".join(errors))
