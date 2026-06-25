---
name: fastapi-websocket-realtime
description: Add WebSocket real-time push to FastAPI + React using channel-based pub/sub with auto-reconnect and fallback polling
source: auto-skill
---

# FastAPI WebSocket Real-Time Updates

This skill implements real-time updates for a FastAPI backend + React frontend using WebSocket with channel-based pub/sub, replacing HTTP polling with push-based updates plus fallback intervals for resilience.

## Architecture

### Backend: WebSocket Manager + Router

**`ws_manager.py`** — Singleton `WebSocketManager` class:
- Manages connected clients as `ConnectedClient` objects (websocket ref + subscriptions set)
- Channel-based subscriptions: `tournament:<id>`, `match:<id>`
- `broadcast_to_channel(channel, event_type, data)` — sends JSON `{type, channel, data}` to all subscribers
- `broadcast(event_type, data)` — sends to all connected clients (global channel)
- Auto-cleanup: disconnected clients removed from subscribers on send failure

**`ws_router.py`** — WebSocket endpoint at `/ws`:
- Accepts connection, assigns `client-id`
- Receives JSON messages: `{action: "subscribe", channel: "tournament:abc"}` or `{action: "unsubscribe", channel: "..."}`
- On disconnect: removes client from all subscriptions

**Modifying REST routers** — Add `from app.ws_manager import ws_manager` and call `await ws_manager.broadcast_to_channel(...)` after each state-changing operation:
- Match create/update/delete → broadcast `match_created/updated/deleted` to `tournament:<id>` and `match:<id>`
- Score/timer update → broadcast `score_updated/timer_updated` to `match:<id>` and `tournament:<id>`
- Player stats create/update/delete → broadcast `player_created/updated/deleted` to `match:<id>`
- Overlay config update → broadcast `overlay_config_updated` to `match:<id>`
- Dota GSI → broadcast `dota_gsi_update` to channel `"gsi"` (not match/tournament channels)

Register in `main.py`:
```python
from app.routers import ws_router
app.include_router(ws_router.router)
```

Add `websockets>=14.0` to `requirements.txt`.

### Frontend: WebSocket Context + Page Integration

**`WebSocketContext.tsx`** — React context provider:
- Connects to `ws://<host>/ws` (URL from `VITE_WS_URL` env)
- Auto-reconnects on disconnect with 3s delay
- On reconnect: re-subscribes all previously subscribed channels
- `subscribe(channel)` / `unsubscribe(channel)` — sends subscribe/unsubscribe messages to WS
- `addListener(eventType, listener)` / `removeListener(eventType, listener)` — register per-event-type callbacks
- `"*"` event type catches all messages

Wrap app in `<WebSocketProvider>` inside `<AuthProvider>` in `main.tsx`.

**Page integration pattern**:

```tsx
const { subscribe, unsubscribe, addListener, removeListener } = useWebSocket();

useEffect(() => {
  const channel = `match:${matchId}`;
  subscribe(channel);

  const handleUpdate = (msg) => {
    // msg.data contains the updated entity
    setState(prev => /* merge update */);
  };

  addListener("score_updated", handleUpdate);
  addListener("timer_updated", handleUpdate);

  return () => {
    unsubscribe(channel);
    removeListener("score_updated", handleUpdate);
    removeListener("timer_updated", handleUpdate);
  };
}, [matchId, subscribe, unsubscribe, addListener, removeListener]);
```

**OverlayPreview — Replace polling**:
- Initial load via REST API (unchanged)
- Subscribe to `match:<id>` channel for push updates
- On WS event: directly update local state (no re-fetch needed for match/config changes)
- On player changes: re-fetch overlay data (player list changes require fresh data)
- Fallback: keep 5s polling interval as safety net when WS is disconnected

**MatchList — Tournament standings**:
- Subscribe to `tournament:<id>` channel
- On match/score/timer/dota events: update matches list in state
- Show "● Live" / "○ Reconnecting" indicator next to subtitle

**MatchControl — Remote state sync**:
- Subscribe to `match:<id>` channel
- On remote score/timer/match/player updates: apply received state to local state
- This lets multiple operators see each other's changes in real-time

### Env Configuration

Add to `.env.example`:
```
VITE_WS_URL=ws://127.0.0.1:8002/ws
```

### Common Pitfalls

- **JS `Set.delete()` vs Python `set.discard()`**: Use `delete()` in JS (throws if missing), `discard()` in Python (no error if missing). Was caught during build.
- **Circular dependency**: `ws_manager` is imported by routers; routers are imported by `main.py`. Keep `ws_manager` as a standalone module with no router imports.
- **Broadcast after commit**: Always call `broadcast_to_channel` AFTER `db.commit()` + `db.refresh()` to ensure data is fresh.
- **Fallback polling**: Overlay still polls at 5s interval as safety net — don't remove this entirely. WS push + fallback = robust solution.
