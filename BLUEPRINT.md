# Zevu AI blueprint

Applied: MCP tools, mobile app, approval endpoints, privacy.

## Architecture
Mobile app / MCP client -> FastAPI (`agent-backend/api`) -> PostgreSQL (`tasks`, `approvals`) -> worker.
Risky actions pause as pending approvals; only a human approves or rejects them.

## Approval endpoints
Set `API_TOKEN` on the API; send `Authorization: Bearer <token>`.
- `POST /approvals` `{action, summary, task_id?, payload?}`
- `GET /approvals?status=pending|approved|rejected`
- `GET /approvals/{id}`
- `POST /approvals/{id}/approve` `{decided_by, note}`
- `POST /approvals/{id}/reject` `{decided_by, note}`
Deciding an already-decided approval returns 409. Schema: `agent-backend/db/init.sql` (`approvals` table).

## MCP tools
`agent-backend/mcp/server.py` (FastMCP, stdio). Tools: `health`, `create_task(title, prompt)`, `get_task`, `request_approval`, `list_pending_approvals`. There is deliberately no approve tool.
Run: `pip install -r agent-backend/mcp/requirements.txt` then `ZEVU_API_URL=http://localhost:8000 API_TOKEN=... python agent-backend/mcp/server.py`

## Mobile app
`mobile/App.tsx` (Expo / React Native): queue tasks, list pending approvals, approve/reject, privacy link.
Run: `cd mobile && npm install && EXPO_PUBLIC_ZEVU_API_URL=http://<host>:8000 npx expo start`
Use a LAN IP or deployed HTTPS URL on a real device, not localhost. Do not ship a privileged token in a public build.

## Privacy
See `privacy.html`: static demo is local-only; backend/mobile/MCP data goes to the operator-configured API and database, is not sold or used for advertising, and should be deleted when no longer needed.

## Verify
GitHub Actions workflow `.github/workflows/verify.yml` byte-compiles the Python backend/MCP code and validates JSON config. Manually: start the backend, `GET /health`, create an approval, approve it from mobile, and confirm a second decision returns 409.
