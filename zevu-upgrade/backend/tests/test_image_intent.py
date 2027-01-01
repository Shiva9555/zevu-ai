import sys, types, asyncio, os
# Mock heavy deps so main imports standalone
for name in ["dotenv","database","router","guardrail","auth","music","jobs","social","goals","fastapi","fastapi.middleware","fastapi.middleware.cors","pydantic"]:
    sys.modules[name]=types.ModuleType(name)
class _App:
    def __init__(self,*a,**k): pass
    def add_middleware(self,*a,**k): pass
    def include_router(self,*a,**k): pass
    def on_event(self,*a,**k):
        return lambda f: f
    def get(self,*a,**k):
        return lambda f: f
    def post(self,*a,**k):
        return lambda f: f
sys.modules["fastapi"].FastAPI=_App
sys.modules["fastapi"].HTTPException=Exception
sys.modules["fastapi"].APIRouter=object
sys.modules["fastapi.middleware.cors"].CORSMiddleware=object
class _BM:
    def __init__(self,**k):
        for kk,v in k.items(): setattr(self,kk,v)
sys.modules["pydantic"].BaseModel=_BM
sys.modules["dotenv"].load_dotenv=lambda: None
sys.modules["database"].init_db=lambda: None
sys.modules["database"].save_chat=lambda *a: None
sys.modules["database"].get_memory=lambda u: []
async def route_chat(m,mem): return {"reply":"ai","provider":"mock","errors":[]}
sys.modules["router"].route_chat=route_chat
sys.modules["router"].gemini_models_diagnostic=lambda: {}
sys.modules["guardrail"].store=types.SimpleNamespace(create=lambda a,p:{"action":a,"payload":p})
for n in ["auth","music"]:
    sys.modules[n].router=object()
sys.modules["jobs"].make_application_draft=lambda u,c,r,j="": {"action":"job_application","company":c,"role":r}
sys.modules["social"].make_post_draft=lambda *a,**k:{}
sys.modules["social"].execute_post=lambda d:{}
sys.modules["jobs"].execute_application=lambda d: {"done":True}
class GS:
    def add_task(self,u,t,due): return {"id":"1","user_id":u,"title":t,"due":due,"done":False}
sys.modules["goals"].store=GS()
sys.path.insert(0, os.path.join(os.path.dirname(__file__),".."))
import main
def chat(msg): return asyncio.run(main.chat(main.ChatIn(user_id='siva',message=msg)))

import os
os.environ.pop("GEMINI_API_KEY",None)
r=chat("create a picture on mango yaa")
assert r["image_url"].startswith("https://image.pollinations.ai/prompt/"), r
assert "mango" in r["image_url"] and "![" in r["reply"] and r["provider"]=="pollinations-image", r
r=chat("draw an image of a cat")
assert r["image_url"] and "cat" in r["image_url"], r
r=chat("what is python")
assert "image_url" not in r, r
print("image tests passed")
