"""Human approval endpoints. Risky agent actions pause here until a person decides."""
import os, uuid
from typing import Literal
import psycopg
from psycopg.rows import dict_row
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/approvals", tags=["approvals"])
DB = os.getenv("DATABASE_URL", "postgresql://zevu:zevu@db:5432/zevu")
TOKEN = os.getenv("API_TOKEN", "")

def auth(authorization: str | None = Header(None)):
    if TOKEN and authorization != f"Bearer {TOKEN}":
        raise HTTPException(401, "unauthorised")

def conn():
    return psycopg.connect(DB, row_factory=dict_row)

class ApprovalIn(BaseModel):
    task_id: str | None = None
    action: str = Field(min_length=1, max_length=200)
    summary: str = Field(min_length=1, max_length=2000)
    payload: dict = {}

class DecisionIn(BaseModel):
    decided_by: str = Field(default="owner", max_length=100)
    note: str = Field(default="", max_length=1000)

@router.post("", dependencies=[Depends(auth)])
def create(body: ApprovalIn):
    aid = str(uuid.uuid4())
    with conn() as c:
        c.execute("INSERT INTO approvals(id,task_id,action,summary,payload) VALUES(%s,%s,%s,%s,%s::jsonb)", (aid, body.task_id, body.action, body.summary, __import__('json').dumps(body.payload)))
    return {"id": aid, "status": "pending"}

@router.get("", dependencies=[Depends(auth)])
def list_approvals(status: Literal["pending","approved","rejected"] = "pending"):
    with conn() as c:
        return c.execute("SELECT * FROM approvals WHERE status=%s ORDER BY created_at DESC LIMIT 100", (status,)).fetchall()

@router.get("/{aid}", dependencies=[Depends(auth)])
def get(aid: str):
    with conn() as c:
        row = c.execute("SELECT * FROM approvals WHERE id=%s", (aid,)).fetchone()
    if not row: raise HTTPException(404, "approval not found")
    return row

def _decide(aid: str, status: str, body: DecisionIn):
    with conn() as c:
        row = c.execute("UPDATE approvals SET status=%s,decided_by=%s,decision_note=%s,decided_at=now() WHERE id=%s AND status='pending' RETURNING *", (status, body.decided_by, body.note, aid)).fetchone()
    if not row: raise HTTPException(409, "approval missing or already decided")
    return row

@router.post("/{aid}/approve", dependencies=[Depends(auth)])
def approve(aid: str, body: DecisionIn): return _decide(aid, "approved", body)

@router.post("/{aid}/reject", dependencies=[Depends(auth)])
def reject(aid: str, body: DecisionIn): return _decide(aid, "rejected", body)
