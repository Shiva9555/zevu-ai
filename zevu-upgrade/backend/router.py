"""Async AI router with pluggable adapters + automatic fallback. Mock mode needs no keys.

Security: API keys are sent only in headers, never in URLs. Errors returned
to clients are short generic codes only -- no URLs, keys, or provider bodies.
"""
import asyncio
import os

try:
    import httpx
except ImportError:
    httpx = None

SYSTEM = (
    "You are Zevu AI, Kuruva Siva's personal agent. Reply in simple English, short and clear. "
    "Understand simple short sentences and Telugu-English mix. Few words are enough; guess intent kindly, do not ask again if meaning is clear. "
    "Telugu words: kavali=want, ravalli/ravali=should come, chey/cheyyi=do/make, ivvu=give, chupinchu=show, repu=tomorrow, ippudu=now, anta=that much/then, bro/yaa=friendly filler. "
    "Examples: 'just create a mango' = make mango picture. 'mango anta ravalli' = mango picture should come. "
    "'repu apply chey' = task for tomorrow. 'TCS ki apply chey' = job application draft for TCS. "
    "'linkedin post chey AI' = LinkedIn post draft about AI. 'open youtube' = browse. "
    "Intents order: video, music, image, task, job, post, browse, chat. Telugu script: \u0c35\u0c40\u0c21\u0c3f\u0c2f\u0c4b=video, \u0c2a\u0c3e\u0c1f=song, \u0c1a\u0c3f\u0c24\u0c4d\u0c30\u0c02=picture, \u0c15\u0c3e\u0c35\u0c3e\u0c32\u0c3f=want, \u0c2e\u0c3e\u0c2e\u0c3f\u0c21\u0c3f=mango. Examples: oka paata create chey=music, create a video yaa=video. If user Telugu, reply simple Telugu-English mix. Never warning/generic answers; give direct answer. External actions need approval first."
)


class ProviderError(RuntimeError):
    """Generic, client-safe provider error code (no secrets, no URLs)."""


def _code_for_status(status: int) -> str:
    if status in (401, 403):
        return "auth_error"
    if status == 404:
        return "model_error"
    if status == 429:
        return "rate_limit"
    if status >= 500:
        return "provider_error"
    return "request_error"


def _safe_code(exc: Exception) -> str:
    if isinstance(exc, ProviderError):
        return str(exc)
    if httpx is not None and isinstance(exc, httpx.HTTPStatusError):
        return _code_for_status(exc.response.status_code)
    if httpx is not None and isinstance(exc, httpx.TimeoutException):
        return "timeout"
    return "provider_error"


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
            return (
                "Good morning, I am Kuruva Siva. I completed B.Tech CSE in Data Science in 2026. "
                "I scored NASSCOM Gold in Data Science and AI. My skills are Python, SQL, machine learning and AI agents. "
                "I am an immediate joiner and ready to relocate."
            )
        return f"Mock Zevu reply (add an API key for real AI): You said: {message}"


class GeminiProvider(Provider):
    name = "gemini"
    # Current models first; env GEMINI_MODEL overrides the first choice.
    # Fast path: flash-lite first, ONE fallback only. No retry chain.
    models = ("gemini-3-flash-preview", "gemini-2.5-flash")
    # OpenAI-compatible endpoint. New AQ.-style Gemini keys can 404 on the
    # native generateContent endpoint with x-goog-api-key; Bearer auth on
    # this endpoint works for both AQ. and older keys.
    base_url = "https://generativelanguage.googleapis.com/v1beta/openai/"

    async def complete(self, message, memory=""):
        key = os.getenv("GEMINI_API_KEY")
        if not key:
            raise ProviderError("no_key")
        if httpx is None:
            raise ProviderError("provider_unavailable")
        models = []
        env_model = os.getenv("GEMINI_MODEL")
        if env_model:
            models.append(env_model)
        models.extend(m for m in self.models if m not in models)
        last_code = "provider_error"
        async with httpx.AsyncClient(timeout=20) as c:
          for model in models[:2]:
            for attempt in range(1):
                try:
                    r = await c.post(
                        self.base_url + "chat/completions",
                        headers={
                            "Authorization": f"Bearer {key}",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": model,
                            "messages": [
                                {"role": "system", "content": SYSTEM},
                                {
                                    "role": "user",
                                    "content": (memory + "\n" + message).strip(),
                                },
                            ],
                        },
                    )
                    if r.status_code >= 400:
                        last_code = _code_for_status(r.status_code)
                        if attempt == 0 and (r.status_code == 429 or r.status_code >= 500):
                            await asyncio.sleep(0.5)
                            continue
                        break
                    data = r.json()
                    text = (
                        data["choices"][0]["message"]["content"] or ""
                    ).strip()
                    if text:
                        return text
                    last_code = "empty_reply"
                    break
                except Exception as e:  # never surface raw error (may contain URL/key)
                    last_code = _safe_code(e)
                    if attempt == 0 and last_code in ("timeout", "provider_error"):
                        await asyncio.sleep(0.5)
                        continue
                    break
        raise ProviderError(last_code)


class ClaudeProvider(Provider):
    name = "claude"
    models = ("claude-sonnet-4-6",)  # env ANTHROPIC_MODEL overrides

    async def complete(self, message, memory=""):
        key = os.getenv("ANTHROPIC_API_KEY")
        if not key:
            raise ProviderError("no_key")
        if httpx is None:
            raise ProviderError("provider_unavailable")
        models = []
        env_model = os.getenv("ANTHROPIC_MODEL") or os.getenv("CLAUDE_MODEL")
        if env_model:
            models.append(env_model)
        models.extend(m for m in self.models if m not in models)
        last_code = "provider_error"
        async with httpx.AsyncClient(timeout=20) as c:
          for model in models[:2]:
            for attempt in range(1):
                try:
                    r = await c.post(
                        "https://api.anthropic.com/v1/messages",
                        headers={
                            "x-api-key": key,
                            "anthropic-version": "2023-06-01",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": model,
                            "max_tokens": 1024,
                            "system": SYSTEM,
                            "messages": [
                                {"role": "user", "content": (memory + "\n" + message).strip()}
                            ],
                        },
                    )
                    if r.status_code >= 400:
                        last_code = _code_for_status(r.status_code)
                        continue
                    blocks = r.json().get("content", [])
                    text = "".join(
                        b.get("text", "") for b in blocks if b.get("type") == "text"
                    ).strip()
                    if text:
                        return text
                    last_code = "empty_reply"
                except Exception as e:
                    last_code = _safe_code(e)
                    continue
        raise ProviderError(last_code)


class OpenAIProvider(Provider):
    name = "openai"

    async def complete(self, message, memory=""):
        key = os.getenv("OPENAI_API_KEY")
        if not key:
            raise ProviderError("no_key")
        if httpx is None:
            raise ProviderError("provider_unavailable")
        model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        try:
            async with httpx.AsyncClient(timeout=20) as c:
                r = await c.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {key}"},
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": SYSTEM},
                            {"role": "user", "content": (memory + "\n" + message).strip()},
                        ],
                    },
                )
                if r.status_code >= 400:
                    raise ProviderError(_code_for_status(r.status_code))
                return r.json()["choices"][0]["message"]["content"]
        except ProviderError:
            raise
        except Exception as e:
            raise ProviderError(_safe_code(e)) from None


class MusePlaceholder(Provider):
    """Placeholder: Muse has no public agent API key flow here; keep slot for future adapter."""

    name = "muse"

    async def complete(self, message, memory=""):
        raise ProviderError("not_configured")


async def gemini_models_diagnostic() -> dict:
    """List Gemini models this server key can access. Names only, never key.

    Tries native models list (x-goog-api-key header), then OpenAI-compatible
    models list (Bearer). Returns generic error code on failure; raw provider
    bodies/URLs are never returned.
    """
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        return {"provider": "gemini", "ok": False, "models": [], "error": "no_key"}
    if httpx is None:
        return {"provider": "gemini", "ok": False, "models": [], "error": "provider_unavailable"}
    last_code = "provider_error"
    attempts = (
        ("https://generativelanguage.googleapis.com/v1beta/models",
         {"x-goog-api-key": key}),
        (GeminiProvider.base_url + "models",
         {"Authorization": f"Bearer {key}"}),
    )
    async with httpx.AsyncClient(timeout=30) as c:
        for url, headers in attempts:
            try:
                r = await c.get(url, headers=headers)
                if r.status_code >= 400:
                    last_code = _code_for_status(r.status_code)
                    continue
                data = r.json()
                names = []
                for m in data.get("models", []) or []:
                    methods = m.get("supportedGenerationMethods") or []
                    if methods and "generateContent" not in methods:
                        continue
                    name = str(m.get("name", "")).removeprefix("models/")
                    if name:
                        names.append(name)
                for m in data.get("data", []) or []:
                    name = str(m.get("id", "")).removeprefix("models/")
                    if name:
                        names.append(name)
                names = sorted(set(names))
                if names:
                    return {"provider": "gemini", "ok": True, "models": names}
                last_code = "empty_reply"
            except Exception as e:
                last_code = _safe_code(e)
                continue
    return {"provider": "gemini", "ok": False, "models": [], "error": last_code}


# Env (Render Environment only, never in code/chat):
#   GEMINI_API_KEY, ANTHROPIC_API_KEY (Claude), OPENAI_API_KEY (OpenAI/GPT)
#   PROVIDER_ORDER=gemini,claude,openai  (optional, this is default)
# Muse model: no public API key available, so no Muse adapter can run.
def default_providers():
    allp = {"gemini": GeminiProvider, "claude": ClaudeProvider, "openai": OpenAIProvider}
    order = [x.strip().lower() for x in os.getenv("PROVIDER_ORDER", "gemini,claude,openai").split(",")]
    providers = [allp[x]() for x in order if x in allp]
    return providers + [MockProvider()]


async def route_chat(message: str, memory: str = "", providers=None) -> dict:
    errors = []
    for p in providers or default_providers():
        try:
            reply = await p.complete(message, memory)
            return {"reply": reply, "provider": p.name, "errors": errors}
        except Exception as e:
            # Client-safe generic code only. Never include str(e) for
            # unknown errors -- it may contain URLs or credentials.
            errors.append(f"{p.name}: {_safe_code(e)}")
    raise RuntimeError("all providers failed")
