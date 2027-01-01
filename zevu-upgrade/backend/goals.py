"""Zevu Phase 2 — Goals and daily tasks tracking, per user."""
import uuid
from datetime import date

class GoalStore:
    def __init__(self):
        self.goals = {}   # id -> dict
        self.tasks = {}   # id -> dict

    def add_goal(self, user_id, title, progress=0):
        g = {"id": str(uuid.uuid4()), "user_id": user_id, "title": title,
             "progress": max(0, min(100, int(progress)))}
        self.goals[g["id"]] = g
        return g

    def set_progress(self, user_id, goal_id, progress):
        g = self.goals.get(goal_id)
        if not g or g["user_id"] != user_id:
            raise KeyError("goal not found for this user")
        g["progress"] = max(0, min(100, int(progress)))
        return g

    def list_goals(self, user_id):
        return [g for g in self.goals.values() if g["user_id"] == user_id]

    def add_task(self, user_id, title, due=""):
        t = {"id": str(uuid.uuid4()), "user_id": user_id, "title": title,
             "due": due or str(date.today()), "done": False}
        self.tasks[t["id"]] = t
        return t

    def toggle_task(self, user_id, task_id):
        t = self.tasks.get(task_id)
        if not t or t["user_id"] != user_id:
            raise KeyError("task not found for this user")
        t["done"] = not t["done"]
        return t

    def today(self, user_id):
        today = str(date.today())
        tasks = [t for t in self.tasks.values()
                 if t["user_id"] == user_id and t["due"] <= today]
        return {"date": today, "tasks": tasks,
                "done": sum(1 for t in tasks if t["done"]), "total": len(tasks)}

store = GoalStore()

try:
    from fastapi import APIRouter
    from pydantic import BaseModel
    router = APIRouter(prefix="/goals", tags=["goals"])
    class GoalIn(BaseModel):
        user_id: str = "siva"; title: str; progress: int = 0
    class TaskIn(BaseModel):
        user_id: str = "siva"; title: str; due: str = ""
    @router.post("")
    def add_goal(d: GoalIn): return store.add_goal(d.user_id, d.title, d.progress)
    @router.get("/{user_id}")
    def list_goals(user_id: str): return {"goals": store.list_goals(user_id)}
    @router.post("/tasks")
    def add_task(d: TaskIn): return store.add_task(d.user_id, d.title, d.due)
    @router.get("/today/{user_id}")
    def today(user_id: str): return store.today(user_id)
except Exception:
    router = None
