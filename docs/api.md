# API Overview

The backend exposes a FastAPI REST API.

Local Swagger UI:

```text
http://127.0.0.1:8002/docs
```

Health check:

```text
GET /api/health
```

Expected response:

```json
{"status":"ok"}
```

## Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login with demo credentials |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Get current user |

Example login body:

```json
{
  "username": "admin",
  "password": "admin123"
}
```

## Tournaments

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tournaments` | List tournaments |
| GET | `/api/tournaments/{tournament_id}` | Get tournament by ID |
| POST | `/api/tournaments` | Create tournament |
| DELETE | `/api/tournaments/{tournament_id}` | Delete tournament |
| GET | `/api/tournaments/{tournament_id}/bracket` | Get tournament bracket |

Example create tournament body:

```json
{
  "title": "Spring Cup",
  "team_names": ["Team Alpha", "Team Beta", "Team Gamma", "Team Delta"],
  "sport": "football",
  "season": "Season 2025/2026",
  "stage": "Draft",
  "status": "draft",
  "date_range": "March 2026"
}
```

Current MVP constraints:

- tournament title is required;
- at least two teams are required;
- duplicate team names are not allowed;
- MVP v0 supports up to eight teams per tournament;
- supported statuses: `draft`, `active`, `completed`.

## Matches

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/matches` | List matches |
| POST | `/api/matches` | Create match |
| GET | `/api/matches/{match_id}` | Get match by ID |
| PATCH | `/api/matches/{match_id}` | Update match metadata |
| DELETE | `/api/matches/{match_id}` | Delete match |

Example create match body:

```json
{
  "home_team": "Team Alpha",
  "away_team": "Team Beta",
  "sport": "football"
}
```

## Score and timer

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/matches/{match_id}/game` | Get match game state |
| PATCH | `/api/matches/{match_id}/game/score` | Update score |
| PATCH | `/api/matches/{match_id}/game/timer` | Update timer |

Example score update body:

```json
{
  "home_score": 1,
  "away_score": 0
}
```

Example timer update body:

```json
{
  "action": "set",
  "seconds": 900
}
```

Supported timer actions are handled by backend logic, for example `start`, `pause`, `reset`, and `set`.

## Player statistics

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/matches/{match_id}/players` | List player stats for match |
| POST | `/api/matches/{match_id}/players` | Add player stats |
| GET | `/api/matches/{match_id}/players/{player_id}` | Get player stats |
| PATCH | `/api/matches/{match_id}/players/{player_id}` | Update player stats |
| DELETE | `/api/matches/{match_id}/players/{player_id}` | Delete player stats |

Example player stats body:

```json
{
  "match_id": "match-id",
  "player_name": "Player One",
  "team": "home",
  "goals": 0,
  "assists": 0,
  "yellow_cards": 0,
  "red_cards": 0,
  "shots": 0,
  "shots_on_target": 0
}
```

## Overlay

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/matches/{match_id}/overlay` | Get overlay data for match |
| PATCH | `/api/matches/{match_id}/overlay/config` | Update overlay config |

Example overlay config body:

```json
{
  "show_score": true,
  "show_timer": true,
  "show_player_stats": false,
  "selected_player_ids": []
}
```
