# StreamHUD — Docker Deployment

## 1. Install Docker & Docker Compose

```bash
# Ubuntu/Debian
sudo apt update
sudo apt install docker.io docker-compose-plugin

# Verify
docker --version
docker compose version
```

## 2. Clone the repository

```bash
git clone git@gitlab.pg.innopolis.university:a.alpysov/streamhud.git
cd streamhud
```

## 3. Build & Run

```bash
docker compose up -d --build
```

This builds both containers and starts them. The site is available at **http://<VM_IP>** (port 80).

## 4. Useful commands

```bash
# View logs
docker compose logs -f

# Restart after code changes
docker compose up -d --build

# Stop
docker compose down

# Stop and delete data volume (⚠️ deletes the database)
docker compose down -v

# Check running containers
docker compose ps
```

## 5. Data persistence

The SQLite database is stored in a Docker volume named `streamhud-data`. It persists across container restarts. To inspect it:

```bash
docker volume inspect streamhud-data
```

Test account: **admin / admin123** (auto-created on first startup).

## 6. Architecture

| Container | Purpose | Internal port | External port |
|-----------|---------|---------------|---------------|
| `streamhud-frontend` | nginx serves static React + proxies `/api` to backend | 80 | **80** |
| `streamhud-backend` | FastAPI + uvicorn | 8000 | none (internal only) |

All external traffic goes through nginx on port 80:
- `/api/*` → proxied to backend container
- everything else → React SPA static files

No CORS issues because frontend and API share the same origin.

## 7. Custom CORS origins (optional)

If you need to allow API access from other origins (e.g., a separate dev server), set `ALLOWED_ORIGINS` in `docker-compose.yml`:

```yaml
services:
  backend:
    environment:
      - ALLOWED_ORIGINS=http://localhost:5173,http://10.93.26.177
```
