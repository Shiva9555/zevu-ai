import sys, types, asyncio, os
# Mock heavy deps so main imports standalone
for name in ["dotenv","database","router","guardrail","auth","music","jobs","goals","fastapi","fastapi.middleware","fastapi.middleware.cors","pydantic"]:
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
sys.modules["jobs"].execute_application=lambda d: {"done":True}
class GS:
    def add_task(self,u,t,due): return {"id":"1","user_id":u,"title":t,"due":due,"done":False}
sys.modules["goals"].store=GS()
sys.path.insert(0, os.path.join(os.path.dirname(__file__),".."))
import main
def chat(msg): return asyncio.run(main.chat(main.ChatIn(user_id="siva",message=msg)))
def test_make_task_not_job_draft():
    r=chat("Make a task: apply data science jobs tomorrow")
    assert "task" in r and "draft" not in r and r["provider"]=="tasks"
    assert "apply data science jobs" in r["task"]["title"].lower()
def test_remind_task():
    assert "task" in chat("Remind me to apply jobs tomorrow")
def test_explicit_job_draft():
    r=chat("Draft a job application for Data Scientist role")
    assert "draft" in r
def test_apply_named_company():
    assert "draft" in chat("Apply to Google for Data Scientist role")
def test_generic_apply_jobs_is_chat():
    r=chat("apply data science jobs tomorrow")
    assert "draft" not in r and "task" not in r
if __name__=="__main__":
    for f in [test_make_task_not_job_draft,test_remind_task,test_explicit_job_draft,test_apply_named_company,test_generic_apply_jobs_is_chat]:
        f(); print(f.__name__,"ok")
