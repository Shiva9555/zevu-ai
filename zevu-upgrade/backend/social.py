"""Zevu Phase 2 — LinkedIn / social draft posts, approval first.

Zevu writes the draft, user sees approval card (SHA-256), only after
Approve may it publish. Publishing needs the platform's own login/API
in the browser or official API — never a password in code or chat.
"""

def make_post_draft(user_id: str, platform: str, topic: str, text: str = "") -> dict:
    from guardrail import store
    body = text or (f"Learning in public: {topic}\n\n"
                    f"Small steps daily. Building, practising, improving.\n"
                    f"#DataScience #AI #Python #LearningInPublic")
    return store.create("social_post",
                        {"user_id": user_id, "platform": platform, "text": body})

def execute_post(draft: dict) -> dict:
    if draft.get("status") != "approved":
        raise ValueError("draft not approved — nothing published")
    return {"published": False,
            "note": "Approved. Publish via official platform API/browser session here. Mock mode publishes nothing."}

try:
    from fastapi import APIRouter
    from pydantic import BaseModel
    router = APIRouter(prefix="/social", tags=["social"])
    class PostIn(BaseModel):
        user_id: str = "siva"; platform: str = "linkedin"; topic: str; text: str = ""
    @router.post("/draft")
    def draft(d: PostIn): return {"draft": make_post_draft(d.user_id, d.platform, d.topic, d.text)}
except Exception:
    router = None
