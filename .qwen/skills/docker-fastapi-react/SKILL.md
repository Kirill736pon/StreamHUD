---
name: docker-fastapi-react
description: Docker Compose setup for FastAPI backend + React/Vite frontend with nginx reverse proxy eliminating CORS
source: auto-skill
extracted_at: '2026-06-16T19:40:12.581Z'
---

# Docker Compose for FastAPI + React/Vite projects

## Architecture

Use **nginx as the single entry point** that serves two roles:
1. Static file server for the React SPA (built by Vite)
2. Reverse proxy for `/api/*` requests to the FastAPI backend container

This eliminates CORS entirely — frontend and API share the same origin.

## Key files

### `docker-compose.yml`

- **backend** service: no external port, only internal (e.g. 8000). Mount a named volume for SQLite data at `/app/data`.
- **frontend** service: builds with `VITE_API_URL=/api` (relative path, not absolute URL). Exposes port 80 to the world. `depends_on: backend`.

```yaml
services:
  backend:
    build: ./backend
    volumes:
      - app-data:/app/data
    restart: unless-stopped

  frontend:
    build:
      context: ./frontend
      args:
        VITE_API_URL: ""
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: unless-stopped

volumes:
  app-data:
```

### `frontend/Dockerfile` (multi-stage)

Stage 1 — Node.js: install deps, build with `VITE_API_URL` as build arg.
Stage 2 — nginx: copy built `/app/dist` to `/usr/share/nginx/html`, copy `nginx.conf`.

```dockerfile
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm config set fetch-retries 5 \
    && npm config set fetch-retry-factor 2 \
    && npm config set fetch-retry-mintimeout 20000 \
    && npm config set fetch-retry-maxtimeout 120000 \
    && npm install --no-audit
COPY . .
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### `frontend/nginx.conf`

Two location blocks:
- `/api/` → `proxy_pass http://backend:8000;` (uses Docker service name as hostname)
- `/` → `try_files $uri $uri/ /index.html;` (SPA fallback)

```nginx
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    location /api/ {
        proxy_pass http://backend:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### `backend/Dockerfile`

Simple Python image — copy `requirements.txt`, install deps, copy `app/`, run uvicorn.

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ ./app/
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

## Critical decisions

1. **`VITE_API_URL=""` (empty string)** — The frontend API client already uses `/api/` prefixed paths (e.g., `/api/auth/login`). Setting `VITE_API_URL=/api` causes a **double prefix bug** (`/api/api/auth/login`). Use an empty string so `fetch("" + "/api/auth/login")` → `/api/auth/login`, which nginx then proxies to the backend. Do NOT use an absolute URL like `http://backend:8000` — that would bypass nginx and hit CORS. The frontend JS runs in the user's browser, so relative paths resolve against the current page origin.

   **`||` vs `??` pitfall:** When the API client reads the env var, it must use **nullish coalescing (`??`)**, not logical OR (`||`). The pattern `const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000"` will replace the empty string `""` with the fallback because `""` is falsy in JS. This silently breaks Docker deployments — the browser sends requests to `localhost:8000` instead of using relative paths through nginx. The fix: `const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000"` — `??` only replaces `null`/`undefined`, preserving the empty string.

2. **Backend not exposed externally** — No `ports:` mapping in docker-compose for backend. Only nginx on port 80 is public. This means all API traffic goes through nginx, which adds proxy headers (`X-Forwarded-*`).

3. **CORS env var** — Make CORS origins configurable via `ALLOWED_ORIGINS` env var (comma-separated). Default to dev-only origins (localhost, VM IP). In Docker prod, CORS is unnecessary since nginx handles it, but the env var allows dev server access if needed.

4. **SQLite volume** — Database path in code is relative to the app directory. In the container, `WORKDIR /app` + volume at `/app/data` keeps the DB persistent. Never suggest `docker compose down -v` to users — it destroys the database.

5. **SPA fallback** — `try_files $uri $uri/ /index.html` ensures React Router works. Without it, direct URL access to routes like `/matches/5` returns 404 from nginx.

6. **VM DNS fix** — On VMs, Docker containers may fail to resolve DNS (`Temporary failure in name resolution`) even when the host has internet. Fix by adding Google DNS to `/etc/docker/daemon.json`: `{ "dns": ["8.8.8.8", "8.8.4.4"] }` then `systemctl restart docker`.

7. **TS strict errors break Docker build** — TypeScript treats unused variables as errors (`TS6133`) during `tsc -b && vite build`. If a Docker build fails on a TS error, fix the source code (e.g., actually use the variable or prefix it with `_`) — don't weaken TS config. The `isSubmitting` pattern: use it to disable the submit button (`disabled={isSubmitting}`) rather than just setting it without reading.

8. **`npm ci` fails with rolldown/Vite native binding in Docker** — The `package-lock.json` generated on Windows contains Windows-specific native bindings (e.g., `@rolldown/binding-win32-x64-msvc`). `npm ci` installs strictly from the lock file, so the Linux container inside Docker gets the wrong binding and `npm run build` crashes with "Cannot find native binding". Fix: **use `npm install` instead of `npm ci`** in the Dockerfile. `npm install` re-resolves platform-specific optional dependencies for the container's OS (Linux). Add retry config for reliability:
   ```dockerfile
   RUN npm config set fetch-retries 5 \
       && npm config set fetch-retry-factor 2 \
       && npm config set fetch-retry-mintimeout 20000 \
       && npm config set fetch-retry-maxtimeout 120000 \
       && npm install --no-audit
   ```
   This is a known npm bug: https://github.com/npm/cli/issues/4828

9. **Exclude WIP/incomplete files from tsconfig** — If files exist in `src/` that import packages not in `dependencies` (e.g., WIP LiveKit integration files importing `@livekit/components-react` before the package is installed), they will break `tsc -b` in Docker even though they're not used in the app. Exclude them from `tsconfig.app.json`:
   ```json
   { "include": ["src"], "exclude": ["src/components/LiveKitVideo.tsx", "src/pages/CameraClient.tsx"] }
   ```
   Vite only bundles files actually imported by the app entry point, so excluded TS files won't affect the production bundle.

## When to apply

Use this pattern when setting up Docker for any project with:
- FastAPI (or similar Python) backend
- React/Vite (or similar SPA) frontend
- SQLite or similar file-based database that needs persistence
