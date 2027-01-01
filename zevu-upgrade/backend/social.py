"""LinkedIn/social post: draft-first SHA approval, never fake posted.
Real post only if platform token env configured (see TOKENS). Else ready_to_post."""
import os
PLATFORMS = ["linkedin", "instagram", "facebook", "threads", "x", "youtube"]
TOKENS = {"linkedin": "LINKEDIN_ACCESS_TOKEN", "instagram": "INSTAGRAM_ACCESS_TOKEN",
          "facebook": "FACEBOOK_PAGE_ACCESS_TOKEN", "threads": "THREADS_ACCESS_TOKEN",
          "x": "X_ACCESS_TOKEN", "youtube": "YOUTUBE_ACCESS_TOKEN"}

def make_post_draft(user_id="siva", platform="linkedin", topic="", text=""):
    from guardrail import store
    platform = (platform or "linkedin").lower()
    if platform not in PLATFORMS: raise ValueError("platform must be one of " + ",".join(PLATFORMS))
    body = text or (f"Learning in public: {topic}\n\nSmall steps daily. Building, practising, improving.\n"
                    "#DataScience #AI #Python #LearningInPublic")
    return store.create("social_post", {"user_id": user_id, "platform": platform, "text": body})

def execute_post(draft):
    if draft.get("status") != "approved":
        raise ValueError("draft not approved - nothing published")
    p = draft["payload"]; platform = p["platform"]; token = os.getenv(TOKENS[platform], "").strip()
    if not token:
        return {"posted": False, "status": "ready_to_post", "payload": p,
                "instructions": f"Add {TOKENS[platform]} in Render Environment for direct posting, or paste this exact text on {platform}. Nothing posted yet."}
    # Generic official-API hook: POST {platform}_API_URL if set, else LinkedIn UGC API.
    try:
        import httpx
        url = os.getenv(platform.upper() + "_API_URL", "").strip()
        if platform == "linkedin" and not url:
            author = os.getenv("LINKEDIN_AUTHOR_URN", "").strip()
            if not author: return {"posted": False, "status": "ready_to_post", "payload": p,
                                    "instructions": "Add LINKEDIN_AUTHOR_URN (urn:li:person:...) in Render. Nothing posted yet."}
            url = "https://api.linkedin.com/v2/ugcPosts"
            body = {"author": author, "lifecycleState": "PUBLISHED",
                    "specificContent": {"com.linkedin.ugc.ShareContent": {"shareCommentary": {"text": p["text"]},
                                        "shareMediaCategory": "NONE"}},
                    "visibility": {"com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC"}}
        else:
            if not url: return {"posted": False, "status": "ready_to_post", "payload": p,
                                 "instructions": f"Add {platform.upper()}_API_URL official endpoint in Render. Nothing posted yet."}
            body = {"text": p["text"]}
        r = httpx.post(url, json=body, headers={"Authorization": "Bearer " + token}, timeout=30)
        r.raise_for_status()
        return {"posted": True, "status": "posted", "platform": platform}
    except Exception:
        return {"posted": False, "status": "post_error", "payload": p,
                "instructions": "Platform API failed. Nothing confirmed posted; post manually with this exact text."}
