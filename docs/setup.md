# Local Setup

This guide explains how to run StreamHUD locally.

## Requirements

- Python 3.11+
- Node.js 20+ recommended
- npm
- Git

## Repository setup

```bash
git clone https://gitlab.pg.innopolis.university/a.alpysov/streamhud.git
cd streamhud
```

## Backend setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

Backend health check:

```text
http://127.0.0.1:8000/api/health
```

Expected response:

```json
{"status":"ok"}
```

Swagger UI:

```text
http://127.0.0.1:8000/docs
```

## Frontend setup

Open a second terminal from the repository root:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

The frontend environment should contain:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Open the app:

```text
http://localhost:5173/login
```

## Demo credentials

```text
Login: admin
Password: admin123
```

## Common issues

### Frontend cannot reach backend

Check that:

- backend is running on port `8000`;
- `frontend/.env.local` contains `VITE_API_URL=http://127.0.0.1:8000`;
- the frontend dev server was restarted after editing `.env.local`.

### Backend dependencies fail to install

Check Python version:

```bash
python3 --version
```

Use Python 3.11 or newer.

### SQLite data looks outdated

Local runtime data is stored under `backend/data/` when generated. This folder is ignored by Git. Delete local generated data only when you intentionally want to reset local demo state.
