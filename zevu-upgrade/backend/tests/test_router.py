import sys, pathlib, asyncio, os
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import router
from router import Provider, MockProvider, route_chat, GeminiProvider, ClaudeProvider

class Fail(Provider):
    name = "fail"
    async def complete(self, message, memory=""):
        raise RuntimeError("down https://example.com/?key=SECRET123")

def test_fallback_to_mock():
    res = asyncio.run(route_chat("Python definition", providers=[Fail(), MockProvider()]))
    assert res["provider"] == "mock" and "Python is" in res["reply"]

def test_errors_sanitized_no_key_no_url():
    res = asyncio.run(route_chat("hello", providers=[Fail(), MockProvider()]))
    joined = " ".join(res["errors"])
    assert "SECRET123" not in joined
    assert "http" not in joined
    assert "key=" not in joined
    assert res["errors"] == ["fail: provider_error"]

def test_current_models():
    assert GeminiProvider.models[0] == "gemini-flash-latest"
    assert "gemini-3.5-flash" in GeminiProvider.models
    assert "gemini-1.5-flash" not in GeminiProvider.models
    assert ClaudeProvider.models[0] == "claude-sonnet-5-5"

def test_gemini_aq_key_openai_compatible_endpoint():
    # Mocked HTTP: AQ.-style keys must use Bearer auth on the
    # OpenAI-compatible endpoint, never x-goog-api-key / generateContent.
    seen = {}

    class FakeResponse:
        status_code = 200
        def json(self):
            return {"choices": [{"message": {"content": "Data science is learning from data."}}]}

    class FakeClient:
        def __init__(self, *a, **kw):
            pass
        async def __aenter__(self):
            return self
        async def __aexit__(self, *a):
            return False
        async def post(self, url, headers=None, json=None):
            seen["url"] = url
            seen["headers"] = headers or {}
            seen["json"] = json or {}
            return FakeResponse()

    old_httpx, old_key = router.httpx, os.environ.get("GEMINI_API_KEY")
    router.httpx = type("H", (), {"AsyncClient": FakeClient})
    os.environ["GEMINI_API_KEY"] = "AQ.test-key-not-real"
    try:
        reply = asyncio.run(GeminiProvider().complete("What is data science?"))
    finally:
        router.httpx = old_httpx
        if old_key is None:
            os.environ.pop("GEMINI_API_KEY", None)
        else:
            os.environ["GEMINI_API_KEY"] = old_key
    assert reply == "Data science is learning from data."
    assert seen["url"] == (
        "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
    )
    assert seen["headers"].get("Authorization") == "Bearer AQ.test-key-not-real"
    assert "x-goog-api-key" not in seen["headers"]
    assert seen["json"]["model"] == "gemini-flash-latest"
    assert seen["json"]["messages"][1]["content"] == "What is data science?"

def test_gemini_fallback_models_expanded():
    assert GeminiProvider.models == (
        "gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash",
        "gemini-2.5-flash-lite", "gemini-3.1-flash-lite",
    )

def test_diagnostic_models_names_only_no_key():
    seen = {}
    class FakeResponse:
        status_code = 200
        def json(self):
            return {"models": [
                {"name": "models/gemini-2.5-flash", "supportedGenerationMethods": ["generateContent"]},
                {"name": "models/text-embedding", "supportedGenerationMethods": ["embedContent"]},
            ]}
    class FakeClient:
        def __init__(self, *a, **kw): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *a): return False
        async def get(self, url, headers=None):
            seen["url"] = url; seen["headers"] = headers or {}
            return FakeResponse()
    old_httpx, old_key = router.httpx, os.environ.get("GEMINI_API_KEY")
    router.httpx = type("H", (), {"AsyncClient": FakeClient})
    os.environ["GEMINI_API_KEY"] = "AQ.test-key-not-real"
    try:
        out = asyncio.run(router.gemini_models_diagnostic())
    finally:
        router.httpx = old_httpx
        if old_key is None: os.environ.pop("GEMINI_API_KEY", None)
        else: os.environ["GEMINI_API_KEY"] = old_key
    assert out == {"provider": "gemini", "ok": True, "models": ["gemini-2.5-flash"]}
    assert "test-key" not in str(out) and "key=" not in seen["url"]

def test_diagnostic_no_key_generic():
    old_key = os.environ.pop("GEMINI_API_KEY", None)
    try:
        out = asyncio.run(router.gemini_models_diagnostic())
    finally:
        if old_key is not None: os.environ["GEMINI_API_KEY"] = old_key
    assert out["ok"] is False and out["error"] == "no_key" and out["models"] == []


def test_gemini_retry_once_on_429_then_success():
    calls = {"n": 0}
    class FakeResponse:
        def __init__(self, status_code): self.status_code = status_code
        def json(self): return {"choices": [{"message": {"content": "ok reply"}}]}
    class FakeClient:
        def __init__(self, *a, **kw): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *a): return False
        async def post(self, url, headers=None, json=None):
            calls["n"] += 1
            return FakeResponse(429 if calls["n"] == 1 else 200)
    old_httpx, old_key = router.httpx, os.environ.get("GEMINI_API_KEY")
    router.httpx = type("H", (), {"AsyncClient": FakeClient})
    os.environ["GEMINI_API_KEY"] = "AQ.test"
    os.environ.pop("GEMINI_MODEL", None)
    try:
        assert asyncio.run(GeminiProvider().complete("hi")) == "ok reply"
    finally:
        router.httpx = old_httpx
        if old_key is None: os.environ.pop("GEMINI_API_KEY", None)
        else: os.environ["GEMINI_API_KEY"] = old_key
    assert calls["n"] == 2

def test_error_codes_distinct_sanitized():
    assert router._code_for_status(429) == "rate_limit"
    assert router._code_for_status(401) == "auth_error"
    assert router._code_for_status(404) == "model_error"
    assert router._code_for_status(503) == "provider_error"
