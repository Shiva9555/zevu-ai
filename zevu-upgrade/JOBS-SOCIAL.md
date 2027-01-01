# Zevu Direct Job Apply + Social Post
Draft first, SHA-256 approval card, never fake submitted/posted.
Endpoints: POST /jobs/apply/draft, /jobs/apply/approve, /social/post/draft, /social/post/approve
Render Environment for real direct action (values only in Render, never chat/GitHub):
- Jobs: BROWSER_WORKER_URL, BROWSER_WORKER_TOKEN
- LinkedIn: LINKEDIN_ACCESS_TOKEN, LINKEDIN_AUTHOR_URN
- Instagram: INSTAGRAM_ACCESS_TOKEN, INSTAGRAM_API_URL
- Facebook: FACEBOOK_PAGE_ACCESS_TOKEN, FACEBOOK_API_URL
- Threads: THREADS_ACCESS_TOKEN, THREADS_API_URL
- X: X_ACCESS_TOKEN, X_API_URL
- YouTube: YOUTUBE_ACCESS_TOKEN, YOUTUBE_API_URL
Without tokens: approve returns ready_to_submit / ready_to_post with exact payload.
