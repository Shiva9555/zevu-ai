import sys, pathlib, asyncio
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from router import Provider, MockProvider, route_chat

class Fail(Provider):
    name="fail"
    async def complete(self, message, memory=""): raise RuntimeError("down")

def test_fallback_to_mock():
    res=asyncio.run(route_chat("Python definition", providers=[Fail(), MockProvider()]))
    assert res["provider"]=="mock" and "Python is" in res["reply"]
