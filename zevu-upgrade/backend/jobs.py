"""Autonomous job skill: draft-first, approval before submit."""
from guardrail import store

def make_application_draft(user_id, company, role, jd_text=""):
    payload = {"user_id":user_id,"company":company,"role":role,
               "resume":"Kuruva_Siva_Aspiring_Data_Scientist.pdf",
               "cover":"I am Kuruva Siva, Aspiring Data Scientist. Skills: Python, SQL, ML, AI agents. "
                       "Projects: Twiggy Genie, Ad Click Fraud. NASSCOM Gold DS 98%, AIE 85%. Immediate joiner.",
               "jd_preview":jd_text[:500]}
    return store.create("job_application", payload)

def execute_application(draft):
    # TODO: plug real portal submitter (LinkedIn/Naukri/company site) here.
    # Called only after guardrail approval hash verification.
    return {"submitted": True, "company": draft["payload"]["company"], "note":"mock submitter — connect real portal adapter"}
