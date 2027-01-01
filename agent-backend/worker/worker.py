"""Zevu AI agent worker blueprint.

Pops task IDs from Redis, loads each task from Postgres, and records a
result. Replace run_agent() with the real model/tool calls; read any API
keys from environment variables, never from source code.
"""

import logging
import os

import psycopg
import redis
from psycopg.rows import dict_row

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("worker")

DATABASE_URL = os.environ["DATABASE_URL"]
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
QUEUE_KEY = "agent:tasks"


def run_agent(prompt: str) -> str:
    """Placeholder agent step. Wire the chosen LLM/tools in here."""
    return f"Blueprint worker received: {prompt}"


def set_status(conn, task_id: str, status: str, result: str | None = None) -> None:
    conn.execute(
        "UPDATE tasks SET status = %s, result = %s, updated_at = now() WHERE id = %s",
        (status, result, task_id),
    )


def process(task_id: str) -> None:
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
        task = conn.execute(
            "SELECT id, prompt FROM tasks WHERE id = %s", (task_id,)
        ).fetchone()
        if task is None:
            log.warning("task %s not found", task_id)
            return
        set_status(conn, task_id, "running")
        conn.commit()
        try:
            result = run_agent(task["prompt"])
        except Exception as exc:  # keep the worker alive for the next task
            log.exception("task %s failed", task_id)
            set_status(conn, task_id, "failed", str(exc))
        else:
            set_status(conn, task_id, "completed", result)


def main() -> None:
    queue = redis.Redis.from_url(REDIS_URL, decode_responses=True)
    log.info("worker waiting on %s", QUEUE_KEY)
    while True:
        _, task_id = queue.blpop(QUEUE_KEY)
        process(task_id)


if __name__ == "__main__":
    main()
