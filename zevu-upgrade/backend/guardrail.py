"""Draft-first guardrail: deterministic SHA-256 over canonical JSON."""
import hashlib, json, uuid

def canonical(payload: dict) -> str:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)

def payload_hash(payload: dict) -> str:
    return hashlib.sha256(canonical(payload).encode("utf-8")).hexdigest()

class DraftStore:
    def __init__(self): self.drafts = {}
    def create(self, action: str, payload: dict) -> dict:
        draft = {"id": str(uuid.uuid4()), "action": action, "payload": payload,
                 "hash": payload_hash(payload), "status": "pending"}
        self.drafts[draft["id"]] = draft
        return draft
    def approve(self, draft_id: str, supplied_hash: str) -> dict:
        draft = self.drafts.get(draft_id)
        if not draft: raise KeyError("draft not found")
        if draft["status"] != "pending": raise ValueError("draft already decided")
        if supplied_hash != draft["hash"] or supplied_hash != payload_hash(draft["payload"]):
            raise ValueError("hash mismatch: payload changed, approval refused")
        draft["status"] = "approved"
        return draft
    def reject(self, draft_id: str) -> dict:
        draft = self.drafts.get(draft_id)
        if not draft: raise KeyError("draft not found")
        draft["status"] = "rejected"
        return draft

store = DraftStore()
