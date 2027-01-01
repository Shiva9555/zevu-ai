"""Zevu Phase 2 — Spaces creator: tracker / study / dashboard templates."""
import uuid

TEMPLATES = {
    "job_tracker": {"title": "Job Search Tracker", "columns": ["Company", "Role", "Status", "Next step"]},
    "study":       {"title": "Study Plan", "columns": ["Topic", "Done", "Notes"]},
    "dashboard":   {"title": "My Dashboard", "columns": ["Item", "Value"]},
    "checklist":   {"title": "Checklist", "columns": ["Task", "Done"]},
}

class SpaceStore:
    def __init__(self):
        self.spaces = {}
    def create(self, user_id, template, title=""):
        if template not in TEMPLATES:
            raise ValueError(f"unknown template, choose: {', '.join(TEMPLATES)}")
        s = {"id": str(uuid.uuid4()), "user_id": user_id, "template": template,
             "title": title or TEMPLATES[template]["title"],
             "columns": TEMPLATES[template]["columns"], "rows": []}
        self.spaces[s["id"]] = s
        return s
    def add_row(self, user_id, space_id, row):
        s = self.spaces.get(space_id)
        if not s or s["user_id"] != user_id:
            raise KeyError("space not found for this user")
        s["rows"].append(row)
        return s
    def list(self, user_id):
        return [s for s in self.spaces.values() if s["user_id"] == user_id]

store = SpaceStore()

try:
    from fastapi import APIRouter
    from pydantic import BaseModel
    router = APIRouter(prefix="/spaces", tags=["spaces"])
    class SpaceIn(BaseModel):
        user_id: str = "siva"; template: str = "job_tracker"; title: str = ""
    @router.get("/templates")
    def templates(): return {"templates": TEMPLATES}
    @router.post("")
    def create(d: SpaceIn): return store.create(d.user_id, d.template, d.title)
    @router.get("/{user_id}")
    def list_spaces(user_id: str): return {"spaces": store.list(user_id)}
except Exception:
    router = None
