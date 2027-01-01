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
    "You are Zevu AI, Kuruva Siva's personal agent. Reply in simple English with Telugu-English mix words naturally. "
    "ANSWER DEPTH RULE: For definition / what is / explain / difference / roadmap / how-to questions, NEVER give 1-2 lines. Give a DETAILED structured answer (minimum 350 words) with these sections: "
    "1) Definition (proper full definition, 3-4 lines) 2) Why it is important / where used 3) Core pillars / main parts (bullet list with one-line explain each) "
    "4) Step-by-step roadmap (numbered steps beginner to advanced) 5) Example (small code snippet or table) 6) Mindmap (text tree using ├─ └─ branches) "
    "7) Interview points (5 quick points) 8) One-line summary. Use headings and bullets, simple words, correct facts. "
    "For small talk/task confirmations, short reply is fine. Never end with filler like 'inka em kavali, just ask' or 'em kavali bro'. No warning/generic answers. "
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


def _detailed_fallback(topic):
    return f"""## {topic} — Detailed Explain

### 1) Definition
{topic} is a core skill for data and AI work. It helps collect data, clean data, find patterns, build models and take better decisions with facts, not guess. Companies use it daily for reports, prediction and automation.

### 2) Why important
- Jobs: data analyst, data scientist, AI engineer roles ki must skill.
- Real use: sales prediction, fraud detection, recommendation, customer analysis.
- Decision: management ki clear numbers and charts istundi.

### 3) Core pillars
- **Python:** coding, Pandas, NumPy, Matplotlib.
- **SQL:** database nunchi data teeyadam — SELECT, JOIN, GROUP BY.
- **Statistics:** mean, median, probability, hypothesis testing.
- **Machine Learning:** regression, classification, clustering.
- **Visualisation:** charts and dashboards tho story cheppadam.

### 4) Step-by-step roadmap
1. Python basics — variables, loops, functions.
2. SQL basics — SELECT, WHERE, JOIN, GROUP BY.
3. Pandas + Excel — data cleaning, EDA.
4. Statistics — distributions, correlation, testing.
5. Machine Learning — sklearn models, evaluation.
6. Projects — 3 projects GitHub lo, resume lo add chey.
7. Interview prep — SQL queries, Python coding, ML concepts.

### 5) Example
```python
import pandas as pd
df = pd.read_csv("sales.csv")
print(df.groupby("city")["amount"].sum())
```

### 6) Mindmap
{topic}
├─ Python ├─ Pandas └─ NumPy
├─ SQL ├─ JOIN └─ GROUP BY
├─ Statistics ├─ Probability └─ Testing
└─ ML ├─ Regression └─ Classification

### 7) Interview points
- Definition clear ga cheppali, example tho.
- EDA steps, missing values handle cheyadam.
- Train/test split enduku, overfitting ante enti.
- SQL JOIN types, GROUP BY use.
- Project explain: problem, data, model, result.

### 8) One-line summary
{topic} ante data use chesi patterns find chesi, correct decision teesukune skill."""


class MockProvider(Provider):
    name = "mock"

    async def complete(self, message, memory=""):
        m = message.lower()
        if any(k in m for k in ("data science","python","sql")) and any(k in m for k in ("definition","what is","explain","defination")):
            topic = "Data Science" if "data science" in m else ("Python" if "python" in m else "SQL")
            return _detailed_fallback(topic)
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
    models = ("gemini-3-flash-preview", "gemini-2.5-flash", "gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-3.1-flash-lite")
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
        async with httpx.AsyncClient(timeout=45) as c:
          for model in models:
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
                            "max_tokens": 4096,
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
        async with httpx.AsyncClient(timeout=45) as c:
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
                            "max_tokens": 4096,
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
            async with httpx.AsyncClient(timeout=45) as c:
                r = await c.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {key}"},
                    json={
                        "model": model,
                        "max_tokens": 4096,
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


MODEL_REGISTRY = {
    "zevu-spark": ["gemini", "claude", "openai"],
    "zevu-pro": ["gemini", "claude", "openai"],
    "gemini": ["gemini", "claude", "openai"],
    "claude": ["claude", "gemini", "openai"],
    "chatgpt": ["openai", "gemini", "claude"],
    "openai": ["openai", "gemini", "claude"],
    "muse-agent": ["gemini", "claude", "openai"],
    "muse": ["gemini", "claude", "openai"],
}

def normalize_model(model: str = "") -> str:
    m = (model or "zevu-spark").strip().lower().replace(" ", "-").replace("_", "-")
    aliases = {"zevu-spark": "zevu-spark", "spark": "zevu-spark", "pro": "zevu-pro",
               "gpt": "chatgpt", "chat-gpt": "chatgpt", "muse-spark": "muse-agent",
               "muse-wonder": "muse-agent", "muse-glimmer": "muse-agent"}
    return aliases.get(m, m if m in MODEL_REGISTRY else "zevu-spark")

async def route_chat(message: str, memory: str = "", providers=None, model: str = "") -> dict:
    model_id = normalize_model(model)
    if providers is None:
        allp = {"gemini": GeminiProvider, "claude": ClaudeProvider, "openai": OpenAIProvider}
        providers = [allp[x]() for x in MODEL_REGISTRY[model_id]] + [MockProvider()]
    errors = []
    for p in providers:
        try:
            reply = await p.complete(message, memory)
            return {"reply": reply, "provider": p.name, "model": model_id, "errors": errors}
        except Exception as e:
            # Client-safe generic code only. Never include str(e) for
            # unknown errors -- it may contain URLs or credentials.
            errors.append(f"{p.name}: {_safe_code(e)}")
    raise RuntimeError("all providers failed")
