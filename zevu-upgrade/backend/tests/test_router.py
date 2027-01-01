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
    assert GeminiProvider.models[0] == "gemini-2.5-flash"
    assert "gemini-2.0-flash" in GeminiProvider.models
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
    assert seen["json"]["model"] == "gemini-2.5-flash"
    assert seen["json"]["messages"][1]["content"] == "What is data science?"
