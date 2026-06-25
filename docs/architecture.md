# Architecture

## Overview

StreamHUD uses a client-server architecture with real-time WebSocket push:

```text
Browser / Operator UI
        |
        | HTTP REST API + WebSocket (/ws)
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
- subscribe to WebSocket channels for real-time updates;
- display tournament, match, player, score, timer, and overlay data;
- provide MVP demo flow.

Important folders:

```text
frontend/src/api/          API client code
frontend/src/components/   reusable UI components
frontend/src/context/      shared frontend context (Auth + WebSocket)
frontend/src/data/         mock/demo data where still used
frontend/src/pages/        route-level pages
frontend/src/types/        shared TypeScript types
```

## Backend

The backend is a FastAPI application with SQLAlchemy models and SQLite storage for MVP/local use.

Main responsibilities:

- provide REST API endpoints;
- provide WebSocket endpoint for real-time push updates;
- store tournaments, teams, matches, player stats, and overlay configuration;
- broadcast state changes to connected WebSocket clients;
- seed demo admin user and bracket templates;
- expose Swagger UI for API inspection.

Important files:

```text
backend/app/main.py          FastAPI application entry point
backend/app/database.py      database initialization/session handling
backend/app/models.py        Pydantic API schemas
backend/app/models_db.py     SQLAlchemy database models
backend/app/ws_manager.py    WebSocket connection manager and broadcast
backend/app/routers/         API route modules
backend/app/routers/ws_router.py  WebSocket endpoint (/ws)
backend/app/services/        business/domain services
```

## WebSocket real-time updates

The backend broadcasts state changes to WebSocket clients via channel-based pub/sub:

- Clients connect to `/ws` and subscribe to channels:
  - `tournament:<id>` — receives match/score/timer/dota updates for a tournament
  - `match:<id>` — receives score/timer/player/overlay/dota updates for a match
- Event types: `match_created`, `match_updated`, `match_deleted`, `score_updated`, `timer_updated`, `player_created`, `player_updated`, `player_deleted`, `overlay_config_updated`, `dota_match_synced`
- Frontend `WebSocketProvider` auto-reconnects on disconnect; pages subscribe/unsubscribe via React context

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
  -> frontend calls backend API (initial load)
  -> frontend subscribes to WebSocket channels (real-time)
  -> backend reads/writes SQLite data
  -> frontend renders updated state
  -> when data changes on server, backend pushes WS event
  -> frontend receives event and updates UI without refresh
  -> overlay preview receives push updates (no polling needed)
```

## MVP design decisions

- Real-time updates use WebSocket with channel-based pub/sub (completed US-05).
- SQLite is enough for local/course MVP. Production can later move to PostgreSQL.
- Authentication is intentionally simple for MVP demo and must be improved before production use.
- Public repository contains only sanitized and redistributable materials.
