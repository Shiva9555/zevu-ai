# Zevu AI — Agent Backend Blueprint

A minimal, runnable starting point for an agent backend: a FastAPI service
that accepts tasks, Postgres for task state, Redis as the queue, and a
worker that processes tasks in the background.

## Layout

```text
agent-backend/
├── docker-compose.yml   # api + worker + postgres + redis
├── .env.example         # placeholders only — copy to .env, never commit .env
├── api/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/main.py      # FastAPI: /health, POST /tasks, GET /tasks/{id}
├── worker/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── worker.py        # pops task IDs from Redis, runs run_agent()
└── db/
    └── init.sql         # tasks table, applied on first Postgres start
```

## Run it

```bash
cd agent-backend
cp .env.example .env   # then set a real local POSTGRES_PASSWORD in .env
docker compose up --build
```

The API is then on <http://localhost:8000> (interactive docs at `/docs`).

## Try it

```bash
curl localhost:8000/health

curl -X POST localhost:8000/tasks \
  -H 'Content-Type: application/json' \
  -d '{"title": "Demo", "prompt": "Summarise this repository"}'
# -> {"id": "<task-id>", "status": "queued"}

curl localhost:8000/tasks/<task-id>
# status moves queued -> running -> completed, with the result filled in
```

## How it flows

1. `POST /tasks` inserts a row into `tasks` and pushes its ID onto the
   Redis list `agent:tasks`.
2. The worker blocks on that list, marks the task `running`, calls
   `run_agent(prompt)` in `worker/worker.py`, and stores the outcome as
   `completed` (or `failed` with the error).
3. `GET /tasks/{id}` reads the current state back from Postgres.

## Next steps

- Replace the placeholder `run_agent()` with real model/tool calls, reading
  any provider API key from an environment variable (add it to `.env` and
  pass it through in `docker-compose.yml`).
- Add authentication before exposing the API beyond localhost.
- Note: `db/init.sql` only runs when the Postgres volume is first created.
  To re-apply it locally, run `docker compose down -v` and start again
  (this deletes local data).

## Secrets

No real secrets are in this folder. `.env.example` holds placeholders only;
your real `.env` must stay uncommitted.
