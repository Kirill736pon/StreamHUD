# Testing and Smoke Checks

This document describes the minimum manual checks for StreamHUD MVP v0.

## Backend smoke check

Start backend:

```bash
cd backend
source venv/bin/activate
python -m uvicorn app.main:app --reload --port 8002
```

Open:

```text
http://127.0.0.1:8002/api/health
```

Expected response:

```json
{"status":"ok"}
```

## Frontend smoke check

Start frontend:

```bash
cd frontend
npm run dev
```

Open:

```text
http://localhost:5173/login
```

Use demo credentials:

```text
admin / admin123
```

## MVP v0 demo flow

1. Login as admin.
2. Open tournament list.
3. Open a tournament.
4. Open match list.
5. Open match control.
6. Change the score for one team.
7. Check that UI shows updated score.
8. Open overlay preview.
9. Check that overlay preview displays the same match data.
10. Refresh the page and check that saved backend state is still available where supported.

## API manual check

Use Swagger UI:

```text
http://127.0.0.1:8002/docs
```

Recommended checks:

- `GET /api/health`
- `POST /api/auth/login`
- `GET /api/tournaments`
- `POST /api/tournaments`
- `GET /api/matches`
- `PATCH /api/matches/{match_id}/game/score`
- `GET /api/matches/{match_id}/overlay`

## Merge request testing note

Every merge request should document what was tested. If a change is documentation-only, write that no runtime testing was needed and explain why.

Minimum MR testing format:

```text
Testing performed:
- Frontend: npm run dev, checked login page
- Backend: uvicorn started, /api/health returned {"status":"ok"}
- Manual flow: login -> tournament -> match control -> score update -> overlay preview
```
