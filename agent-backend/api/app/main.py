"""Zevu AI agent API blueprint.

Accepts agent tasks, stores them in Postgres, and enqueues their IDs on
Redis for the worker. Configuration comes only from environment variables.
"""

import os
import uuid

import psycopg
import redis
from fastapi import FastAPI, HTTPException
from psycopg.rows import dict_row
from pydantic import BaseModel, Field

DATABASE_URL = os.environ["DATABASE_URL"]
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
QUEUE_KEY = "agent:tasks"

app = FastAPI(title="Zevu AI Agent API", version="0.1.0")
queue = redis.Redis.from_url(REDIS_URL, decode_responses=True)


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    prompt: str = Field(min_length=1)


def db():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)


@app.get("/health")
def health():
    with db() as conn:
        conn.execute("SELECT 1")
    queue.ping()
    return {"status": "ok"}


@app.post("/tasks", status_code=202)
def create_task(payload: TaskCreate):
    task_id = str(uuid.uuid4())
    with db() as conn:
        conn.execute(
            "INSERT INTO tasks (id, title, prompt) VALUES (%s, %s, %s)",
            (task_id, payload.title, payload.prompt),
        )
    queue.rpush(QUEUE_KEY, task_id)
    return {"id": task_id, "status": "queued"}


@app.get("/tasks/{task_id}")
def get_task(task_id: uuid.UUID):
    with db() as conn:
        row = conn.execute(
            "SELECT id, title, prompt, status, result, created_at, updated_at "
            "FROM tasks WHERE id = %s",
            (str(task_id),),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="task not found")
    row["id"] = str(row["id"])
    return row


from .approvals import router as approvals_router

app.include_router(approvals_router)
