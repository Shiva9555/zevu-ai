"""Zevu Phase 2 — Calendar events and reminders, per user.

Local events work now. Google Calendar sync uses the same Google OAuth
as auth.py (tokens in backend only) — plug the Calendar API call into
sync_google() after the user connects Google.
"""
import uuid
from datetime import datetime

class CalendarStore:
    def __init__(self):
        self.events = {}
    def add(self, user_id, title, when, remind_minutes=30):
        # when: ISO string like 2027-01-02T10:00
        datetime.fromisoformat(when)  # validate, raises ValueError if bad
        e = {"id": str(uuid.uuid4()), "user_id": user_id, "title": title,
             "when": when, "remind_minutes": remind_minutes}
        self.events[e["id"]] = e
        return e
    def list(self, user_id):
        return sorted([e for e in self.events.values() if e["user_id"] == user_id],
                      key=lambda e: e["when"])
    def upcoming(self, user_id, now_iso=None):
        now = now_iso or datetime.now().isoformat(timespec="minutes")
        return [e for e in self.list(user_id) if e["when"] >= now]

store = CalendarStore()

def sync_google(user_id):
    return {"ok": False, "note": "Connect Google first (auth.py OAuth), then plug Google Calendar API here."}

try:
    from fastapi import APIRouter
    from pydantic import BaseModel
    router = APIRouter(prefix="/calendar", tags=["calendar"])
    class EventIn(BaseModel):
        user_id: str = "siva"; title: str; when: str; remind_minutes: int = 30
    @router.post("")
    def add(d: EventIn): return store.add(d.user_id, d.title, d.when, d.remind_minutes)
    @router.get("/{user_id}")
    def list_events(user_id: str): return {"events": store.list(user_id)}
except Exception:
    router = None
