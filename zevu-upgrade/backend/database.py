"""SQLite default; set DATABASE_URL to Postgres in production (swap driver as needed)."""
import os, sqlite3, json
DB_PATH = os.getenv("SQLITE_PATH", "zevu.db")
def conn():
    c = sqlite3.connect(DB_PATH); c.row_factory = sqlite3.Row; return c
def init_db():
    with conn() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT, email TEXT);
        CREATE TABLE IF NOT EXISTS chats(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, message TEXT, reply TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS memory(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, fact TEXT);
        CREATE TABLE IF NOT EXISTS oauth_tokens(user_id TEXT PRIMARY KEY, provider TEXT, token_encrypted TEXT);
        CREATE TABLE IF NOT EXISTS applications(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, company TEXT, role TEXT, status TEXT);
        """)
def save_chat(user_id, message, reply):
    with conn() as c: c.execute("INSERT INTO chats(user_id,message,reply) VALUES(?,?,?)",(user_id,message,reply))
def get_memory(user_id):
    with conn() as c:
        rows=c.execute("SELECT fact FROM memory WHERE user_id=?",(user_id,)).fetchall()
    return "\n".join(r["fact"] for r in rows)
def save_token(user_id, provider, token_encrypted):
    with conn() as c:
        c.execute("INSERT OR REPLACE INTO oauth_tokens VALUES(?,?,?)",(user_id,provider,token_encrypted))
def get_token(user_id):
    with conn() as c:
        r=c.execute("SELECT token_encrypted FROM oauth_tokens WHERE user_id=?",(user_id,)).fetchone()
    return r["token_encrypted"] if r else None
