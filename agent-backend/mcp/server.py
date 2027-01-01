"""Zevu MCP server: exposes agent tasks/approvals as MCP tools over the API.
Safety: tools may REQUEST approval; only a human via API/mobile may approve."""
import os
import httpx
from mcp.server.fastmcp import FastMCP

API = os.getenv("ZEVU_API_URL", "http://localhost:8000").rstrip("/")
TOKEN = os.getenv("API_TOKEN", "")
mcp = FastMCP("zevu-ai")

def call(method, path, **kw):
    headers = {"Authorization": f"Bearer {TOKEN}"} if TOKEN else {}
    r = httpx.request(method, API + path, headers=headers, timeout=30, **kw)
    r.raise_for_status()
    return r.json()

@mcp.tool()
def health() -> dict:
    """Check Zevu API health."""
    return call("GET", "/health")

@mcp.tool()
def create_task(goal: str) -> dict:
    """Queue a new agent task with the given goal."""
    return call("POST", "/tasks", json={"goal": goal})

@mcp.tool()
def get_task(task_id: str) -> dict:
    """Get status and result of a task."""
    return call("GET", f"/tasks/{task_id}")

@mcp.tool()
def request_approval(action: str, summary: str, task_id: str = "") -> dict:
    """Pause for human approval before a risky/irreversible action."""
    return call("POST", "/approvals", json={"action": action, "summary": summary, "task_id": task_id or None, "payload": {}})

@mcp.tool()
def list_pending_approvals() -> list:
    """List approvals awaiting a human decision (read-only)."""
    return call("GET", "/approvals?status=pending")

if __name__ == "__main__":
    mcp.run()  # stdio transport by default
