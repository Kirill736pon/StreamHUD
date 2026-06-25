---
name: gsi-spectator-mode
description: Handle Dota 2 GSI spectator/observer mode where hero/player data is nested in team2/team3 structures with selected_unit flag
source: auto-skill
extracted_at: '2026-06-25T14:19:07.379Z'
---

# Dota 2 GSI Spectator Mode — selected_unit Detection

## Problem

When a Dota 2 client runs in **spectator/observer mode**, the Game State Integration JSON structure changes drastically compared to player mode. The root-level `player` and `hero` nodes no longer contain data about a single active player — instead they become nested dicts organized by teams. The current spectator's own Steam account appears in the top-level `player` node, which is wrong for the HUD overlay.

### Structure in player mode (playing):
```json
{
  "player": { "name": "Player1", "steamid": "123", "hero_id": 1, ... },
  "hero": { "name": "npc_dota_hero_axe", "id": 1, "level": 6, ... },
  "allplayers": { "0": { ... }, "1": { ... } }
}
```

### Structure in spectator mode (watching):
```json
{
  "player": {
    "team2": { "player0": { "name": "DirePlayer1", "steamid": "...", ... }, ... },
    "team3": { "player0": { "name": "RadiantPlayer1", "steamid": "...", ... }, ... }
  },
  "hero": {
    "team2": { "player0": { "name": "npc_dota_hero_axe", "id": 1, "selected_unit": false }, ... },
    "team3": { "player0": { "name": "npc_dota_hero_lina", "id": 2, "selected_unit": true }, ... }
  }
}
```

**Key:** The slot where `selected_unit: true` appears in `hero.teamX.playerY` indicates which player the spectator has clicked on / is currently observing with their camera.

## Detection Algorithm

1. Check if `hero` node contains `team2` or `team3` keys → spectator mode
2. Iterate over both teams (`team2` = Dire, `team3` = Radiant) and all slots (`player0`…`player4`)
3. Find the slot where `selected_unit === true`
4. Use the same team/slot coordinates to fetch player info from `player.teamX.playerY` (name, steamid, stats)
5. Merge hero data (hero name, hero_id) + player data (nickname, steamid, kills, etc.) into a single observed-player dict
6. If no `selected_unit` found, fall back to flat `allplayers` hero/slot matching (player mode)

## Implementation Locations

This logic must exist in **both** backend and frontend because:
- Backend (`gsi_service.py`) resolves the observed player for WebSocket broadcast and REST status endpoint
- Frontend (`OverlayPreview.tsx`, `MatchControl.tsx`) resolves the observed player from raw `GsiState` for display when `observed_player` payload is stale or missing

### Backend: `backend/app/services/gsi_service.py`

- `_find_selected_spectator_player()` — new method that searches team2/team3 hero structure for `selected_unit: true`, then cross-references player node at matching coordinates
- `_get_observed_player()` — modified to call `_find_selected_spectator_player()` first; if it returns a dict, use that as the observed player; otherwise fall back to existing `allplayers` matching logic
- The returned dict uses the same field names as the existing `GsiPlayer` pattern (`name`, `steamid`, `team`, `hero_name`, `kills`, etc.) so downstream code doesn't need changes

### Frontend: `frontend/src/api/client.ts`

The TypeScript type strategy is **NOT** a union on `GsiHero`/`GsiPlayer` — union types break property access (`hero.name`, `player.team`) throughout existing code because TypeScript can't narrow without explicit guards. Instead:

- `GsiHero` stays as the **flat type** with all fields including `selected_unit?: boolean`
- Separate **helper types** for spectator nested structure:
  - `GsiSpectatorHeroTeams = { team2?: Record<string, GsiHero>; team3?: Record<string, GsiHero> }`
  - `GsiSpectatorPlayerTeams = { team2?: Record<string, GsiPlayer>; team3?: Record<string, GsiPlayer> }`
- `GsiState.player` and `GsiState.hero` use **union with helper types**: `GsiHero | GsiSpectatorHeroTeams` and `GsiPlayer | GsiSpectatorPlayerTeams`
- Code that reads `state.hero.name` / `state.player.team` must use **type assertions**: `(state.hero as GsiHero | undefined)?.name` or guard with `isSpectatorHeroStructure()` first then cast

### Frontend: `OverlayPreview.tsx` and `MatchControl.tsx`

Utility functions (duplicated in both files, matching existing project pattern):
- `isSpectatorHeroStructure(hero)` — checks if hero has `team2`/`team3` keys
- `findSelectedSpectatorPlayer(state)` — searches team/slot structure for `selected_unit: true`, returns merged `GsiPlayer` object
- `getObservedGsiPlayer(state)` — updated to try `findSelectedSpectatorPlayer` first, then fall back to `allplayers` matching; in spectator mode, casts `state.hero` to `GsiHero | undefined` (skipping team structure) for hero/slot matching since those point to the viewer, not the selected player

- **`normalizeGsiTeam()`** is required by `findSelectedSpectatorPlayer()` — it must be present in both `OverlayPreview.tsx` and `MatchControl.tsx`. It was previously only in OverlayPreview; adding it to MatchControl is necessary.

## CFG File

Add `"buildings" "1"` to the GSI cfg file — Valve may truncate spectator data without this flag enabled.

```cfg
"buildings"     "1"
```

## Build & Deployment Notes

### Docker Frontend Build — rolldown binding fix

The frontend Dockerfile originally used `npm ci`, which strictly follows `package-lock.json` generated on Windows. In the Docker container (Linux), the Windows-specific rolldown native binding (`@rolldown/binding-win32-x64-msvc`) causes a build crash. Fix: replace `npm ci --no-audit --prefer-offline` with `npm install --no-audit` — npm resolves the correct platform-specific optional dependencies for the container's OS.

### TypeScript Build — WIP LiveKit files

`LiveKitVideo.tsx` and `CameraClient.tsx` are WIP files that reference `livekit-client` / `@livekit/components-react` packages not yet in `package.json`. They cause `tsc -b` to fail in Docker. Fix: exclude them from `tsconfig.app.json`:

```json
"exclude": ["src/components/LiveKitVideo.tsx", "src/pages/CameraClient.tsx"]
```

## Important Edge Cases

- **No `selected_unit` found** — spectator hasn't clicked on any player yet, or all `selected_unit` flags are `false`. In this case `_find_selected_spectator_player()` returns `None` and the system falls back to the flat `allplayers` matching logic.
- **Partial GSI updates** — GSI sends incremental deltas. The `hero` node may arrive with only one team's data or one slot. The deep merge in `GsiService` accumulates these over time, so `selected_unit` should appear once the spectator clicks a player.
- **Top-level `hero.name` / `hero.id` in spectator mode** — these will be `undefined`/`None` because the hero node is the team structure, not a flat object. Frontend `getObservedGsiPlayer()` must guard against this by checking `isSpectatorHeroStructure()` before reading `hero.name`/`hero.id`.
- **Type safety** — `GsiHero` is a union type; code must check which variant it is before accessing flat fields vs nested team dicts. TypeScript discriminated union isn't auto-discriminated, so use `isSpectatorHeroStructure()` runtime check.

## Team Mapping

| Key | Team | Normalization |
|-----|------|---------------|
| `team2` | Dire | `normalizeGsiTeam("team2")` → `"dire"` |
| `team3` | Radiant | `normalizeGsiTeam("team3")` → `"radiant"` |

The same normalization is used in backend `_normalize_team()` and frontend `normalizeGsiTeam()`.
