"""Direct job apply: draft-first, SHA approval, never fake submitted.
Real submit only if BROWSER_WORKER_URL (+ BROWSER_WORKER_TOKEN) configured.
Else ready_to_submit + exact payload + instructions."""
import os
from guardrail import store

def make_application_draft(user_id, company, role, jd_text="", apply_url=""):
    payload = {"user_id": user_id, "company": company, "role": role, "apply_url": apply_url,
               "resume": "Kuruva_Siva_Aspiring_Data_Scientist.pdf",
               "cover": "I am Kuruva Siva, Aspiring Data Scientist. Skills: Python, SQL, ML, AI agents. "
                        "Projects: Twiggy Genie, Ad Click Fraud. NASSCOM Gold DS 98%, AIE 85%. Immediate joiner.",
               "jd_preview": (jd_text or "")[:500]}
    return store.create("job_application", payload)

def execute_application(draft):
    if draft.get("status") != "approved":
        raise ValueError("draft not approved - nothing submitted")
    worker = os.getenv("BROWSER_WORKER_URL", "").strip()
    if not worker:
        return {"submitted": False, "status": "ready_to_submit", "payload": draft["payload"],
                "instructions": "Add BROWSER_WORKER_URL (+ BROWSER_WORKER_TOKEN) in Render Environment for direct submit, or open apply_url and submit this exact payload manually. Nothing submitted yet."}
    try:
        import httpx
        headers = {"Authorization": "Bearer " + os.getenv("BROWSER_WORKER_TOKEN", "")}
        r = httpx.post(worker.rstrip("/") + "/apply", json=draft["payload"], headers=headers, timeout=60)
        r.raise_for_status(); data = r.json()
        return {"submitted": bool(data.get("submitted")), "status": data.get("status", "worker_done"),
                "company": draft["payload"]["company"], "worker": data}
    except Exception:
        return {"submitted": False, "status": "worker_error", "payload": draft["payload"],
                "instructions": "Browser worker failed. Nothing confirmed submitted; submit manually with this payload."}
