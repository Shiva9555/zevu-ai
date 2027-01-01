"""Zevu Phase 2 — Background daily work (scheduler).

Like Muse working after the app closes: daily job search draft,
bill/deadline reminders, daily plan. Run this as a Render Cron Job:
  python background.py
It only PREPARES drafts/reminders. Sending/applying still needs the
user's approval card. Free Render web service sleeps; a cron job or
paid instance is needed for true always-on background work.
"""
from datetime import date

DAILY_JOBS = [
    {"name": "daily_job_search", "time": "09:00",
     "does": "Search matching fresher jobs, prepare application drafts for approval"},
    {"name": "deadline_reminders", "time": "08:00",
     "does": "Check bills, forms and interviews due today/tomorrow, prepare reminder"},
    {"name": "daily_plan", "time": "07:30",
     "does": "Build today's plan from goals and tasks"},
]

def run_daily(user_id: str = "siva") -> dict:
    """Prepare today's background results. Sends nothing outside."""
    results = []
    for job in DAILY_JOBS:
        results.append({"job": job["name"], "status": "prepared",
                        "note": job["does"] + " (mock run — plug search/calendar here)"})
    return {"user_id": user_id, "date": str(date.today()), "results": results,
            "approval_needed_before_sending": True}

if __name__ == "__main__":
    import json
    print(json.dumps(run_daily(), indent=2))

try:
    from fastapi import APIRouter
    router = APIRouter(prefix="/background", tags=["background"])
    @router.get("/jobs")
    def jobs(): return {"jobs": DAILY_JOBS}
    @router.post("/run/{user_id}")
    def run(user_id: str): return run_daily(user_id)
except Exception:
    router = None
