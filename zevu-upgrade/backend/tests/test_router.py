import sys, pathlib, asyncio
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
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
