"""Zevu AI backend — async FastAPI."""
import os, re
from urllib.parse import quote
from datetime import date, timedelta
from dotenv import load_dotenv
load_dotenv()
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from database import init_db, save_chat, get_memory
from router import route_chat, gemini_models_diagnostic
from guardrail import store
from auth import router as auth_router
from music import router as music_router
import jobs, social
try:
    from goals import store as goal_store
except Exception:
    goal_store = None
_tasks = {}

app = FastAPI(title="Zevu AI Backend")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.include_router(auth_router); app.include_router(music_router)

@app.on_event("startup")
def startup(): init_db()

class ChatIn(BaseModel):
    user_id: str = "siva"
    message: str
class ApproveIn(BaseModel):
    hash: str
class JobIn(BaseModel):
    user_id: str = "siva"; company: str; role: str; jd: str = ""; jd_text: str = ""; apply_url: str = ""
class SocialIn(BaseModel):
    user_id: str = "siva"; platform: str = "linkedin"; topic: str = ""; text: str = ""
class DraftApproveIn(BaseModel):
    draft_id: str; hash: str

@app.get("/health")
def health(): return {"ok": True, "service": "zevu-ai"}

@app.get("/browse")
def browse(url: str):
    from browser_tool import fetch_page
    try: return fetch_page(url)
    except ValueError as e: raise HTTPException(400, str(e))

@app.get("/diagnostic/models")
async def diagnostic_models():
    # Safe: model names + generic error code only. Never key or raw errors.
    return await gemini_models_diagnostic()

def _task_intent(msg):
    m = msg.strip().lower()
    return bool(re.match(r"(make|create|add|set)\s+(a\s+)?(task|todo|reminder)\b", m)
                or re.match(r"(remind me|todo)\b", m))

def _save_task(user_id, msg):
    title = re.sub(r"^\s*(make|create|add|set)\s+(a\s+)?(task|todo|reminder)\s*[:\-]?\s*", "", msg.strip(), flags=re.I)
    title = re.sub(r"^\s*remind me(\s+to)?\s*", "", title, flags=re.I).strip() or msg.strip()
    due = str(date.today() + timedelta(days=1)) if "tomorrow" in msg.lower() else str(date.today())
    if goal_store is not None:
        return goal_store.add_task(user_id, title, due)
    import uuid
    t = {"id": str(uuid.uuid4()), "user_id": user_id, "title": title, "due": due, "done": False}
    _tasks[t["id"]] = t
    return t

def _job_draft_intent(m):
    # Only explicit application draft / apply to a named company or role.
    if re.search(r"(draft|prepare|make|create).{0,30}(job application|application draft)", m):
        return True
    return bool(re.search(r"\bapply\s+(to|for|at)\s+[a-z0-9]", m)
                and not re.search(r"\bapply\s+(to|for|at)\s+(data science |ai |ml )?(jobs?|roles?)\b", m))


def _image_prompt(msg):
    m=re.search(r"\b(create|generate|draw|make|paint)\b.*\b(picture|image|photo|drawing|art)\b\s*(of|on|for)?\s*(.*)",msg,re.I|re.S)
    if not m: return None
    subj=(m.group(4) or "").strip(" .!yaa") or "a beautiful scene"
    return subj

async def _gemini_image(prompt):
    key=os.getenv("GEMINI_API_KEY")
    if not key: return None
    try:
        import httpx
    except Exception:
        return None
    for model in ("gemini-2.5-flash-image","gemini-3.1-flash-image"):
        try:
            async with httpx.AsyncClient(timeout=20) as c:
                r=await c.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                    headers={"x-goog-api-key":key,"Content-Type":"application/json"},
                    json={"contents":[{"parts":[{"text":f"Create an image: {prompt}"}]}]})
            if r.status_code!=200: continue
            for part in r.json()["candidates"][0]["content"]["parts"]:
                d=part.get("inlineData") or part.get("inline_data")
                if d and d.get("data"):
                    return f"data:{d.get('mimeType','image/png')};base64,{d['data']}"
        except Exception:
            continue
    return None

async def _make_image(prompt):
    url=await _gemini_image(prompt)
    if url: return url,"gemini-image"
    return "https://image.pollinations.ai/prompt/"+quote(prompt+" , high quality, detailed")+"?width=1024&height=1024&nologo=true","pollinations-image"

@app.post("/chat")
async def chat(data: ChatIn):
    m = data.message.lower()
    # Task intent first: "Make a task: apply data science jobs tomorrow" is a task, not a draft.
    if _task_intent(data.message):
        task = _save_task(data.user_id, data.message)
        reply = f"Task saved: {task['title']} (due {task['due']})."
        save_chat(data.user_id, data.message, reply)
        return {"reply": reply, "task": task, "provider": "tasks"}
    # External-action intents become drafts, never direct sends.
    if "draft an email" in m or "send email" in m:
        draft = store.create("send_email", {"to":"hr@example.com","subject":"Application — Kuruva Siva",
            "body":"Respected Sir/Madam, I am Kuruva Siva, Aspiring Data Scientist. Please find my resume attached. Thank you."})
        return {"reply":"I made an email draft. Please check and approve — nothing is sent yet.","draft":draft,"provider":"guardrail"}
    if _job_draft_intent(m):
        draft = jobs.make_application_draft(data.user_id, "Example Company", "Data Scientist Fresher")
        return {"reply":"I prepared a job application draft. Approve only if company and role are correct.","draft":draft,"provider":"guardrail"}
    prompt = _image_prompt(data.message)
    if prompt:
        image_url, provider = await _make_image(prompt)
        reply = f"Here is your picture: {prompt}\n\n![{prompt}]({image_url})"
        save_chat(data.user_id, data.message, f"Image created: {prompt}")
        return {"reply": reply, "image_url": image_url, "provider": provider, "errors": []}
    result = await route_chat(data.message, get_memory(data.user_id))
    save_chat(data.user_id, data.message, result["reply"])
    return result

@app.post("/jobs/draft")
def job_draft(data: JobIn):
    return {"draft": jobs.make_application_draft(data.user_id, data.company, data.role, data.jd or data.jd_text, data.apply_url)}

@app.post("/drafts/{draft_id}/approve")
def approve(draft_id: str, data: ApproveIn):
    try: draft = store.approve(draft_id, data.hash)
    except Exception as e: raise HTTPException(400, str(e))
    if draft["action"] == "job_application":
        result = jobs.execute_application(draft)
    elif draft["action"] == "social_post":
        result = social.execute_post(draft)
    elif draft["action"] == "send_email":
        result = {"sent": True, "note": "mock sender — plug Gmail send here after approval"}
    else:
        result = {"done": True, "action": draft["action"]}
    return {"approved": True, "result": result}

@app.post("/drafts/{draft_id}/reject")
def reject(draft_id: str):
    try: store.reject(draft_id)
    except Exception as e: raise HTTPException(400, str(e))
    return {"rejected": True, "note": "Nothing was sent."}


@app.post("/jobs/apply/draft")
def jobs_apply_draft(data: JobIn):
    return {"draft": jobs.make_application_draft(data.user_id, data.company, data.role, data.jd or data.jd_text, data.apply_url)}

@app.post("/jobs/apply/approve")
def jobs_apply_approve(data: DraftApproveIn):
    try: draft = store.approve(data.draft_id, data.hash)
    except Exception as e: raise HTTPException(400, str(e))
    if draft["action"] != "job_application": raise HTTPException(400, "not a job draft")
    return {"approved": True, "result": jobs.execute_application(draft)}

@app.post("/social/post/draft")
def social_post_draft(data: SocialIn):
    try: return {"draft": social.make_post_draft(data.user_id, data.platform, data.topic, data.text)}
    except Exception as e: raise HTTPException(400, str(e))

@app.post("/social/post/approve")
def social_post_approve(data: DraftApproveIn):
    try: draft = store.approve(data.draft_id, data.hash)
    except Exception as e: raise HTTPException(400, str(e))
    if draft["action"] != "social_post": raise HTTPException(400, "not a social draft")
    return {"approved": True, "result": social.execute_post(draft)}
