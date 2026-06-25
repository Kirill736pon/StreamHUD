---
name: real-time-websockets
description: Add WebSocket real-time push updates to a FastAPI + React project using channel-based pub/sub and auto-reconnect context
source: auto-skill
extracted_at: '2026-06-22T18:12:28.751Z'
---

# Real-Time Updates via WebSocket (FastAPI + React)

## Context

StreamHUD originally used HTTP polling for live data (OverlayPreview polled at 1200ms, MatchControl synced timer at 5s intervals). For real-time tournament standings and match results (US-05), this needed to be replaced with WebSocket push so updates appear instantly without manual page refresh.

## Architecture: Channel-based Pub/Sub

The pattern uses **channel subscriptions** so clients only receive events relevant to them:

| Channel pattern | Who subscribes | What events |
|-----------------|---------------|-------------|
| `tournament:{id}` | MatchList page (tournament view) | match_created, match_updated, match_deleted, score_updated, timer_updated, dota_match_synced |
| `match:{id}` | MatchControl, OverlayPreview (per-match view) | all match/score/timer/player/overlay events |
| `global` | (future: dashboard) | tournament-level changes |

Clients send `{action: "subscribe", channel: "tournament:abc123"}` after connecting.

## Step 1 — Backend WebSocket Manager

Create `backend/app/ws_manager.py`:

```python
class WebSocketManager:
    _clients: dict[str, ConnectedClient]          # client_id → {websocket, subscriptions}
    _channel_subscribers: dict[str, set[str]]      # channel → set of client_ids

    async def connect(client_id, websocket)        # accept + register
    async def disconnect(client_id)                # remove + unsubscribe from all channels
    async def subscribe(client_id, channel)        # add to channel subscriber set
    async def unsubscribe(client_id, channel)      # remove from channel subscriber set
    async def broadcast_to_channel(channel, event_type, data)  # send to all subscribers of a channel
    async def broadcast(event_type, data)           # send to ALL connected clients
```

Key points:
- Use a **singleton instance** (`ws_manager = WebSocketManager()`) imported by all routers
- On disconnect, clean up channel subscriptions to avoid stale references
- Catch send failures and disconnect broken clients automatically

## Step 2 — WebSocket Router

Create `backend/app/routers/ws_router.py`:

```python
@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    client_id = f"client-{uuid.uuid4().hex[:8]}"
    await ws_manager.connect(client_id, websocket)
    # Loop: receive JSON messages with action="subscribe"/"unsubscribe"
    # On WebSocketDisconnect: ws_manager.disconnect(client_id)
```

Register in `main.py`: `app.include_router(ws_router.router)`

Add `websockets>=14.0` to `requirements.txt`.

## Step 3 — Broadcast from existing REST endpoints

**Pattern:** After every state-changing REST operation (create, update, delete), broadcast the result via `ws_manager.broadcast_to_channel()`.

Import `ws_manager` in each router and add broadcast calls AFTER `db.commit()` + `db.refresh()`:

```python
# Example: after updating a match score
response = _match_to_response(match)
await ws_manager.broadcast_to_channel(
    f"match:{match_id}", "score_updated", response.model_dump()
)
await ws_manager.broadcast_to_channel(
    f"tournament:{match.tournament_id}", "score_updated", response.model_dump()
)
return response
```

Routers to modify:
| Router | Events to broadcast |
|--------|---------------------|
| `matches_router` | match_created, match_updated, match_deleted |
| `score_timer_router` | score_updated, timer_updated |
| `player_stats_router` | player_created, player_updated, player_deleted |
| `overlay_router` | overlay_config_updated |
| `dota_router` | dota_gsi_update (on channel "gsi") |
| `tournaments_router` | tournament_created, tournament_updated, tournament_deleted (future) |

**Important:** Always broadcast AFTER commit, not before. The `model_dump()` call converts the Pydantic response to a dict that can be JSON-serialized over WS.

For delete events, broadcast just the ID: `{"id": match_id}` since the full object is gone.

## Step 4 — Frontend WebSocket Context

Create `frontend/src/context/WebSocketContext.tsx`:

```typescript
type WebSocketContextValue = {
  isConnected: boolean;
  subscribe: (channel: string) => void;
  unsubscribe: (channel: string) => void;
  addListener: (eventType: string, listener: (msg) => void) => void;
  removeListener: (eventType: string, listener: (msg) => void) => void;
};
```

Key implementation details:
- **Auto-reconnect:** On `ws.onclose`, schedule `setTimeout(connect, 3000)`. On reconnect, re-subscribe to all previously subscribed channels.
- **Listener registry:** `Map<eventType, Set<listener>>` — multiple components can register for the same event type
- **Wildcard listener:** eventType `"*"` receives all events (useful for debugging)
- **Channel tracking:** `subscriptionsRef` tracks channels; on reconnect, re-send subscribe messages for all tracked channels
- **Cleanup:** On component unmount, unsubscribe from channels and remove listeners

Wrap the app in `main.tsx`:
```tsx
<AuthProvider>
  <WebSocketProvider>
    <App />
  </WebSocketProvider>
</AuthProvider>
```

WS URL: `VITE_WS_URL` env var (default `ws://localhost:8000/ws`).

**Bug catch:** JavaScript `Set` uses `.delete()` not `.discard()` (Python). Use `.delete()` for unsubscribing channels.

## Step 5 — Update frontend pages

### MatchList (tournament standings)
- Subscribe to `tournament:{tournamentId}` channel
- On WS events (`match_created`, `match_updated`, `score_updated`, etc.), update `matches` state array in-place
- No manual refresh needed — standings update automatically
- Add a live status indicator: `{isConnected ? " ● Live" : " ○ Reconnecting"}`

### OverlayPreview (broadcast HUD)
- Replace 1200ms polling with WS push
- Initial HTTP load on mount, then WS events update match/score/overlay_config in-place
- Keep a **5-second fallback refresh** interval for resilience when WS is disconnected
- On `overlay_config_updated`: update config in overlayData state directly (no HTTP round-trip)
- On `player_created/updated/deleted`: full overlay HTTP refresh (player list changes are complex)

### MatchControl (admin panel)
- Subscribe to `match:{matchId}` channel
- On remote events from other users, call `applyMatchState()` to sync local state
- Timer sync: remote `timer_updated` → applyMatchState (avoids conflict with local timer interval)
- Player changes: remote events trigger `getPlayersRequest()` to refresh the full player list

## Step 6 — Dota sync UI integration

Add to MatchControl a panel for entering Dota match IDs:
- Input field for `dota_match_id`
- Button calls `syncDotaMatchRequest()` → backend pulls from OpenDota → broadcasts via WS
- All tournament viewers (MatchList, OverlayPreview) receive the update in real-time
- After sync, also call `getPlayersRequest()` to refresh the local player list

## Acceptance criteria mapping

| Criterion | How it's met |
|-----------|-------------|
| Standings update automatically without page refresh | MatchList subscribes to `tournament:{id}` WS channel — score/match events push directly to state |
| Match results appear as soon as they are entered | All match-modifying endpoints broadcast immediately after DB commit |
| No manual refresh needed to see latest results | OverlayPreview uses WS push + fallback; MatchList is purely push-driven |

## Key decisions & lessons learned

1. **Channel-based, not broadcast-all** — clients subscribe to specific `tournament:{id}` or `match:{id}` channels, avoiding irrelevant noise
2. **Broadcast after commit, not before** — ensures WS data is always consistent with DB state
3. **Fallback polling for resilience** — OverlayPreview keeps a 5s interval; if WS disconnects, polling picks up. When WS reconnects, push takes over
4. **`model_dump()` for serialization** — Pydantic v2 uses `.model_dump()` not `.dict()` to convert response objects to JSON-safe dicts
5. **WS URL needs separate env var** — `VITE_WS_URL` because the WS protocol (`ws://`) differs from the API protocol (`http://`)
6. **Auto-reconnect must re-subscribe** — on reconnect, iterate `subscriptionsRef` and send subscribe messages for all tracked channels
7. **Delete events carry only ID** — the deleted entity is gone from DB, so broadcast `{"id": deleted_id}` not the full object
