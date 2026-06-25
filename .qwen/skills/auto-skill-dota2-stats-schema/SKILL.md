---
name: dota2-stats-schema
description: Define and implement Dota 2 player/match statistics schema with OpenDota API auto-pull integration for StreamHUD
source: auto-skill
extracted_at: '2026-06-22T16:59:54.432Z'
---

# Dota 2 Statistics Schema & OpenDota Integration

## Context

StreamHUD originally had a football-specific `PlayerStats` model (goals, assists, yellow_cards, red_cards, shots, shots_on_target). For Dota 2 tournaments, these fields are irrelevant — a completely different set of statistics is needed. The goal is to auto-pull statistics from Dota 2 via the OpenDota API rather than manual entry.

## Step 1 — Research OpenDota API capabilities

Fetch the schema endpoint to understand available data fields:
- URL: `https://api.opendota.com/api/schema`
- Key tables: `matches` (match-level data) and `player_matches` (per-player per-match data)
- The docs page at `https://www.opendota.com/api` requires JavaScript; use `/schema` endpoint or `/heroes` directly instead

Core endpoints needed:
| Endpoint | Purpose |
|----------|---------|
| `/matches/{match_id}` | Full match details with all player stats |
| `/players/{account_id}/recentMatches` | Recent 20 matches for a player |
| `/heroes` | Hero list for hero_id → hero_name mapping |
| `/proMatches` | Recent pro/tournament matches |

Rate limits: OpenDota is free but rate-limited. Optional `OPENDOTA_API_KEY` for higher limits.

## Step 2 — Define minimal MVP statistics fields

### Per-player per-match (PlayerStats for Dota 2):

**Core stats (must-have for MVP):**
| Field | Type | OpenDota source | Description |
|-------|------|-----------------|-------------|
| `kills` | int | `kills` | Убийства |
| `deaths` | int | `deaths` | Смерти |
| `assists` | int | `assists` | Ассисты |
| `hero_id` | int | `hero_id` | ID героя |
| `hero_name` | str | mapped from `/heroes` | Localized hero name |
| `level` | int | `level` | Hero level at match end |
| `gold_per_min` | int | `gold_per_min` | GPM |
| `xp_per_min` | int | `xp_per_min` | XPM |
| `net_worth` | int | `net_worth` | Net worth |
| `last_hits` | int | `last_hits` | Creep last hits |
| `denies` | int | `denies` | Denies |
| `hero_damage` | int | `hero_damage` | Damage to heroes |
| `tower_damage` | int | `tower_damage` | Damage to buildings |
| `hero_healing` | int | `hero_healing` | Healing to heroes |
| `player_slot` | int | `player_slot` | 0-4=Radiant, 128-132=Dire |
| `team` | Literal["radiant","dire"] | derived from slot | Side |
| `lane_role` | int | `lane_role` | Lane role (1=core, 2=support, 3=off) |

### Per-match additions (Match model extensions):
| Field | Type | OpenDota source | Description |
|-------|------|-----------------|-------------|
| `duration` | int | `duration` | Match length in seconds |
| `radiant_win` | bool | `radiant_win` | Radiant victory |
| `first_blood_time` | int | `first_blood_time` | FB timestamp (sec) |
| `dota_match_id` | str (unique) | `match_id` | Dota/OpenDota match ID for linking |

## Step 3 — Migrate existing models (IMPLEMENTED)

**Important lesson:** Renaming `hero` → `hero_name` causes cascading changes across routers, frontend types, and components. Track all references carefully.

The football fields were kept as **nullable Optional** (not removed) for backward compat. New Dota 2 fields are also Optional (nullable in DB) so both sport types can coexist.

Files modified:
- `backend/app/models_db.py` — SQLAlchemy PlayerStats and Match models
- `backend/app/models.py` — Pydantic schemas (PlayerStatsCreate, PlayerStatsUpdate, PlayerStatsResponse, MatchResponse)
- `backend/app/database.py` — SQLite ALTER TABLE migrations (hero→hero_name data copy + all new columns)
- `backend/app/routers/player_stats_router.py` — `_to_response()` field mapping
- `backend/app/routers/overlay_router.py` — `_match_to_response()` and `_player_to_response()`
- `backend/app/routers/matches_router.py` — `_match_to_response()`
- `backend/app/main.py` — register new dota_router
- `frontend/src/api/client.ts` — BackendMatch, BackendPlayerStats, payload types
- `frontend/src/pages/MatchControl.tsx` — PlayerStatsDraft type, demo data, form bindings
- `frontend/src/pages/PlayerProfile.tsx` — hero reference
- `frontend/src/pages/OverlayPreview.tsx` — HudPlayer type, mapStatsToHudPlayer, fallback players

**Migration pattern for SQLite:** Since SQLite doesn't support DROP COLUMN easily, we use `ALTER TABLE ADD COLUMN` for each new field and keep old columns nullable. The `init_db()` function in `database.py` checks `PRAGMA table_info` and adds missing columns on startup — this handles both fresh installs and upgrades from the football-only schema.

## Step 4 — OpenDota integration service (IMPLEMENTED)

Created `backend/app/services/dota_service.py`:

```python
class DotaService:
    # Uses httpx.AsyncClient for async HTTP requests
    # Hero cache: dict[int, str] populated from /heroes endpoint
    
    async def fetch_match(self, dota_match_id: int) -> dict
        # GET /matches/{dota_match_id} → raw JSON
    
    async def fetch_player_recent_matches(self, account_id: int) -> list[dict]
        # GET /players/{account_id}/recentMatches
    
    async def sync_match_to_db(self, dota_match_id, session, ...) -> Match
        # Fetch + map all fields + create PlayerStats rows
        # Handles both new match creation and update of existing synced match
        # Derives team from player_slot (< 128 = radiant, >= 128 = dire)
        # Maps lane_role to readable role string via LANE_ROLE_MAP
```

Added `httpx>=0.27.0` to `requirements.txt`.

## Step 5 — API endpoints (IMPLEMENTED)

Created `backend/app/routers/dota_router.py` with prefix `/dota`:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/dota/sync-match` | POST | Fetch & persist match + all 10 players from OpenDota by dota_match_id |
| `/dota/heroes` | GET | Return cached hero_id→hero_name mapping |
| `/dota/match/{dota_match_id}/preview` | GET | Preview raw OpenDota data without DB sync |

Usage: `POST /api/dota/sync-match?dota_match_id=123456789&home_team_name=Radiant&away_team_name=Dire`

## Step 6 — Hero mapping (IMPLEMENTED)

- `DotaService.hero_cache: dict[int, str]` — populated on first request to `/heroes`
- Maps `hero_id` → `localized_name` from OpenDota
- Used in `sync_match_to_db()` when creating PlayerStats rows
- Exposed via `GET /dota/heroes` endpoint

## Key decisions & lessons learned

1. **Manual trigger, not automatic polling** — operator enters Dota match ID, system pulls stats once
2. **No Steam API key needed** — OpenDota is free; optional `OPENDOTA_API_KEY` env var for rate limits
3. **Keep football fields nullable, don't remove** — backward compat; both sports coexist in same table
4. **`hero` → `hero_name` rename is a cascading change** — must update: models_db.py, models.py (Pydantic), all router `_to_response()` functions, all frontend TypeScript types, and all TSX component property access. Use grep to find every `.hero` reference.
5. **player_slot determines team** — slots 0-4 = Radiant, 128-132 = Dire; implemented in dota_service.py
6. **SQLite migration via ALTER TABLE ADD COLUMN** — check `PRAGMA table_info` for missing columns in `init_db()`. For the hero→hero_name rename: add `hero_name` column, then `UPDATE player_stats SET hero_name = hero`
7. **dota_match_id is unique on Match** — prevents duplicate syncs; `sync_match_to_db()` checks for existing match and updates if found
