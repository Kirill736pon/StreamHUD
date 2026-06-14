# Architecture

## Overview

StreamHUD uses a simple client-server architecture:

```text
Browser / Operator UI
        |
        | HTTP REST API
        v
FastAPI backend
        |
        | SQLAlchemy
        v
SQLite database for MVP/local development
```

## Frontend

The frontend is a React + TypeScript + Vite application.

Main responsibilities:

- render admin/operator UI;
- manage page routing;
- call backend REST API;
- display tournament, match, player, score, timer, and overlay data;
- provide MVP demo flow.

Important folders:

```text
frontend/src/api/          API client code
frontend/src/components/   reusable UI components
frontend/src/context/      shared frontend context
frontend/src/data/         mock/demo data where still used
frontend/src/pages/        route-level pages
frontend/src/types/        shared TypeScript types
```

## Backend

The backend is a FastAPI application with SQLAlchemy models and SQLite storage for MVP/local use.

Main responsibilities:

- provide REST API endpoints;
- store tournaments, teams, matches, player stats, and overlay configuration;
- seed demo admin user and bracket templates;
- expose Swagger UI for API inspection.

Important files:

```text
backend/app/main.py          FastAPI application entry point
backend/app/database.py      database initialization/session handling
backend/app/models.py        Pydantic API schemas
backend/app/models_db.py     SQLAlchemy database models
backend/app/routers/         API route modules
backend/app/services/        business/domain services
```

## Data model summary

Core entities:

- `User` - simplified MVP admin user;
- `Tournament` - tournament metadata;
- `Team` - teams linked to a tournament;
- `Match` - match state, score, timer, bracket links;
- `PlayerStats` - match-level player statistics;
- `OverlayConfig` - display options for broadcast overlay;
- `TournamentBracket` / bracket templates - bracket structure for tournaments.

## Runtime flow

```text
Admin opens frontend
  -> frontend calls backend API
  -> backend reads/writes SQLite data
  -> frontend renders updated state
  -> overlay preview reads match data from backend
```

## MVP design decisions

- REST API is enough for MVP v0. Real-time updates can be added later through WebSocket or Server-Sent Events.
- SQLite is enough for local/course MVP. Production can later move to PostgreSQL.
- Authentication is intentionally simple for MVP demo and must be improved before production use.
- Public repository contains only sanitized and redistributable materials.
