# StreamHUD

StreamHUD is a web platform for managing student sports broadcasts. The product helps organizers and broadcast operators manage tournaments, matches, scores, timers, players, and broadcast overlays from one interface.

The initial version focuses on traditional student sports broadcasts rather than esports-only scenarios. The main goal is to provide a simple admin/operator interface and a broadcast overlay preview that can later be used in tools such as OBS or vMix.

## Project status

Current stage: **MVP v0**

MVP v0 is a runnable technical foundation. It does not implement the full final product yet, but it demonstrates the core product direction:

* administrator login;
* tournament list;
* match list;
* match control page;
* player profile page;
* backend API foundation;
* score update through backend;
* overlay preview that receives data from backend.

## Main MVP v0 flow

```text
Login
  -> Tournament list
  -> Match list
  -> Match control
  -> Overlay preview
```

The key demo scenario is:

1. Admin logs in.
2. Admin opens a tournament.
3. Admin opens a match.
4. Admin changes the match score.
5. Backend saves the updated score.
6. Overlay preview displays the updated score.

## Tech stack

### Frontend

* React
* TypeScript
* Vite
* React Router
* CSS modules/files by page

### Backend

* Python
* FastAPI
* SQLAlchemy
* SQLite
* Uvicorn
* Pydantic

## Repository structure

```text
StreamHud/
├── backend/
│   ├── app/
│   │   ├── routers/
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── models.py
│   │   └── models_db.py
│   ├── requirements.txt
│   └── DEPLOY.md
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── data/
│   │   ├── pages/
│   │   ├── styles/
│   │   └── types/
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
│
├── reports/
│   └── week2/
│
├── README.md
├── LICENSE
└── .gitignore
```

## Local setup

The project requires two running services:

* backend on port `8002`;
* frontend on port `5173`.

### 1. Clone the repository

```bash
git clone https://gitlab.pg.innopolis.university/a.alpysov/streamhud.git
cd streamhud
```

## Backend setup

Go to the backend folder:

```bash
cd backend
```

Create and activate a virtual environment:

```bash
python3 -m venv venv
source venv/bin/activate
```

Install dependencies:

```bash
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Run backend:

```bash
python -m uvicorn app.main:app --reload --port 8002
```

Backend health check:

```text
http://127.0.0.1:8002/api/health
```

Expected response:

```json
{"status":"ok"}
```

Swagger UI:

```text
http://127.0.0.1:8002/docs
```

## Frontend setup

Open a new terminal and go to the frontend folder:

```bash
cd frontend
```

Create local environment file:

```bash
cp .env.example .env.local
```

The file `frontend/.env.local` should contain:

```env
VITE_API_URL=http://127.0.0.1:8002
```

Install dependencies:

```bash
npm install
```

Run frontend:

```bash
npm run dev
```

Open the application:

```text
http://localhost:5173/login
```

## Demo credentials

```text
Login: admin
Password: admin123
```

## MVP v0 smoke check

Use this scenario to verify that MVP v0 works correctly.

### Backend check

1. Start backend.
2. Open:

```text
http://127.0.0.1:8002/api/health
```

3. Check that response is:

```json
{"status":"ok"}
```

### Frontend and integration check

1. Start frontend.
2. Open:

```text
http://localhost:5173/login
```

3. Log in using:

```text
admin / admin123
```

4. Open the tournament list.
5. Open matches for a tournament.
6. Open match control.
7. Press `+1` for one of the teams.
8. Check that the page shows that the score was saved to backend.
9. Open overlay preview.
10. Check that overlay preview displays the updated score.

## API overview

The backend provides a FastAPI application with Swagger UI.

Main API groups:

* authentication;
* matches;
* score and timer state;
* player statistics;
* overlay data and configuration.

Useful endpoints:

```text
GET  /api/health
POST /api/auth/login
POST /api/auth/logout
GET  /api/matches
GET  /api/matches/{match_id}
GET  /api/matches/{match_id}/game
PATCH /api/matches/{match_id}/game/score
PATCH /api/matches/{match_id}/game/timer
GET  /api/matches/{match_id}/players
GET  /api/matches/{match_id}/overlay
```

Full API documentation is available at:

```text
http://127.0.0.1:8002/docs
```

## Environment files

The repository contains:

```text
frontend/.env.example
```

Each developer should create their own local file:

```text
frontend/.env.local
```

Example:

```env
VITE_API_URL=http://127.0.0.1:8002
```

Do not commit `.env.local`.

## Current limitations

MVP v0 is a technical foundation, not the final product.

Current limitations:

* tournament list and some match list data still use frontend mock data;
* backend integration is currently focused on authentication, score updates, and overlay data;
* player profile page still uses mock data;
* timer UI is not fully integrated yet;
* authentication is simplified for MVP v0 demo purposes;
* no production authorization/session mechanism yet;
* no real-time WebSocket/SSE synchronization yet;
* SQLite is used for local MVP v0 development.
