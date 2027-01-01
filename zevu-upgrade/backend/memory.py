"""Zevu Phase 2 — Memory: per-user facts, personality, recall.

Simple English: Zevu remembers name, goal and preferences per user.
Mock mode: in-memory store. Production: swap store for database.py tables.
No secrets here.
"""
from dataclasses import dataclass, field

@dataclass
class Personality:
    agent_name: str = "Zevu"
    avatar: str = "zevu-logo.webp"
    style: str = "simple"          # simple | detailed
    language: str = "English"
    tone: str = "friendly"

    def system_prompt(self, user_name: str = "") -> str:
        return (f"You are {self.agent_name}, a personal AI agent. "
                f"Reply in {self.language}, {self.style} style, {self.tone} tone. "
                f"User: {user_name or 'friend'}. Use saved memory. "
                f"Before any outside action, make a draft and ask approval.")

class MemoryStore:
    """Per-user private memory. One user never sees another user's facts."""
    def __init__(self):
        self._facts = {}        # user_id -> list[str]
        self._personality = {}  # user_id -> Personality

    def add(self, user_id: str, fact: str) -> list:
        fact = fact.strip()
        if not fact:
            raise ValueError("fact is empty")
        facts = self._facts.setdefault(user_id, [])
        if fact not in facts:
            facts.append(fact)
        return list(facts)

    def list(self, user_id: str) -> list:
        return list(self._facts.get(user_id, []))

    def delete(self, user_id: str, fact: str) -> list:
        facts = self._facts.get(user_id, [])
        if fact in facts:
            facts.remove(fact)
        return list(facts)

    def recall(self, user_id: str, query: str = "") -> str:
        facts = self.list(user_id)
        if query:
            q = query.lower()
            hits = [f for f in facts if any(w in f.lower() for w in q.split() if len(w) > 3)]
            facts = hits or facts
        return "\n".join(facts)

    def get_personality(self, user_id: str) -> Personality:
        return self._personality.setdefault(user_id, Personality())

    def set_personality(self, user_id: str, **kw) -> Personality:
        p = self.get_personality(user_id)
        for k, v in kw.items():
            if hasattr(p, k) and v:
                setattr(p, k, v)
        return p

store = MemoryStore()

try:
    from fastapi import APIRouter
    from pydantic import BaseModel
    router = APIRouter(prefix="/memory", tags=["memory"])
    class FactIn(BaseModel):
        user_id: str = "siva"; fact: str
    class PersonalityIn(BaseModel):
        user_id: str = "siva"; agent_name: str = ""; style: str = ""; language: str = ""
    @router.get("/{user_id}")
    def list_memory(user_id: str): return {"facts": store.list(user_id)}
    @router.post("")
    def add_memory(d: FactIn): return {"facts": store.add(d.user_id, d.fact)}
    @router.post("/personality")
    def set_personality(d: PersonalityIn):
        p = store.set_personality(d.user_id, agent_name=d.agent_name, style=d.style, language=d.language)
        return {"agent_name": p.agent_name, "style": p.style, "language": p.language}
except Exception:  # fastapi not installed (tests)
    router = None
