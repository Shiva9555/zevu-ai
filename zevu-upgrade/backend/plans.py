"""Zevu Phase 2 — Free / Plus plans and usage limits.

Honest limit: taking real payment needs a payment gateway account
(Razorpay/Stripe) and its keys in Render env. This file only defines
plans and checks limits; it does not charge anyone.
"""

PLANS = {
    "free":  {"name": "Free",  "price_inr_month": 0,   "chat_per_day": 50,
              "music_per_day": 2,  "job_drafts_per_day": 5,  "spaces": 3},
    "plus":  {"name": "Plus",  "price_inr_month": 199, "chat_per_day": 1000,
              "music_per_day": 50, "job_drafts_per_day": 100, "spaces": 100},
    "plus3": {"name": "Plus 3 months", "price_inr_month": 499, "chat_per_day": 1000,
              "music_per_day": 50, "job_drafts_per_day": 100, "spaces": 100},
    "plus12": {"name": "Plus 1 year", "price_inr_month": 1499, "chat_per_day": 1000,
               "music_per_day": 50, "job_drafts_per_day": 100, "spaces": 100},
}

class Usage:
    def __init__(self):
        self.plan = {}    # user_id -> plan key
        self.counts = {}  # (user_id, day, feature) -> int

    def set_plan(self, user_id, plan):
        if plan not in PLANS:
            raise ValueError("unknown plan")
        self.plan[user_id] = plan
        return PLANS[plan]

    def get_plan(self, user_id):
        return PLANS[self.plan.get(user_id, "free")]

    def check_and_count(self, user_id, feature, day="today"):
        """Return (allowed, used, limit). Counts only when allowed."""
        plan = self.get_plan(user_id)
        limit_key = {"chat": "chat_per_day", "music": "music_per_day",
                     "job_draft": "job_drafts_per_day"}.get(feature)
        if not limit_key:
            return True, 0, 0
        key = (user_id, day, feature)
        used = self.counts.get(key, 0)
        if used >= plan[limit_key]:
            return False, used, plan[limit_key]
        self.counts[key] = used + 1
        return True, used + 1, plan[limit_key]

usage = Usage()

try:
    from fastapi import APIRouter
    router = APIRouter(prefix="/plans", tags=["plans"])
    @router.get("")
    def list_plans(): return {"plans": PLANS}
    @router.get("/{user_id}")
    def my_plan(user_id: str): return usage.get_plan(user_id)
except Exception:
    router = None
