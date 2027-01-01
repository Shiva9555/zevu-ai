"""Zevu AI backend — async FastAPI."""
import os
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
import jobs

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
    user_id: str = "siva"; company: str; role: str; jd_text: str = ""

@app.get("/health")
def health(): return {"ok": True, "service": "zevu-ai"}

@app.get("/diagnostic/models")
async def diagnostic_models():
    # Safe: model names + generic error code only. Never key or raw errors.
    return await gemini_models_diagnostic()

@app.post("/chat")
async def chat(data: ChatIn):
    m = data.message.lower()
    # External-action intents become drafts, never direct sends.
    if "draft an email" in m or "send email" in m:
        draft = store.create("send_email", {"to":"hr@example.com","subject":"Application — Kuruva Siva",
            "body":"Respected Sir/Madam, I am Kuruva Siva, Aspiring Data Scientist. Please find my resume attached. Thank you."})
        return {"reply":"I made an email draft. Please check and approve — nothing is sent yet.","draft":draft,"provider":"guardrail"}
    if "apply" in m and "job" in m:
        draft = jobs.make_application_draft(data.user_id, "Example Company", "Data Scientist Fresher")
        return {"reply":"I prepared a job application draft. Approve only if company and role are correct.","draft":draft,"provider":"guardrail"}
    result = await route_chat(data.message, get_memory(data.user_id))
    save_chat(data.user_id, data.message, result["reply"])
    return result

@app.post("/jobs/draft")
def job_draft(data: JobIn):
    return {"draft": jobs.make_application_draft(data.user_id, data.company, data.role, data.jd_text)}

@app.post("/drafts/{draft_id}/approve")
def approve(draft_id: str, data: ApproveIn):
    try: draft = store.approve(draft_id, data.hash)
    except Exception as e: raise HTTPException(400, str(e))
    if draft["action"] == "job_application":
        result = jobs.execute_application(draft)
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
