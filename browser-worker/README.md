# Zevu Browser Worker (Step 5)
Deploy as separate service: `npm i && npx playwright install chromium && WORKER_TOKEN=<random> npm start`
Backend env: `BROWSER_WORKER_URL=https://<worker>`, `BROWSER_WORKER_TOKEN=<same random>`.
Rules: only jobs with user approval run; proof screenshot returned; no passwords stored; user logs in once in worker profile / official OAuth.
