---
name: livekit-integration
description: LiveKit WebRTC SFU integration patterns for StreamHUD — URL configuration, token flow, camera-client, overlay subscription, and overlay config persistence
source: auto-skill
extracted_at: '2026-06-19T20:47:56.149Z'
---

# LiveKit Integration for StreamHUD

## Architecture mapping

- LiveKit **room** = Match (one room per match, e.g. `match_123`)
- Participant **identity** = `match_{matchId}_{playerStatsId}` — token encodes who the player is
- Camera-client page: `/camera-client?token=XYZ&url=...` — no auth, no nav, pure publish UI
- HUD overlay: subscribes to match room, renders tracks by participant identity
- MatchControl: operator UI generates camera links per player

## URL configuration (critical Docker networking issue)

The backend and frontend connect to LiveKit from **different networks**:

| Context | URL format | Example |
|---------|-----------|---------|
| Backend → LiveKit (internal Docker) | `http://livekit:7880` | Used for server-side API calls, not in token response |
| Browser client → LiveKit (external) | `ws://localhost:7880` or `ws://<host>:7880` | WebSocket protocol, host must be reachable from browser |
| Production | `wss://<domain>:7880` | TLS requires `wss://` protocol |

### Two separate env vars

**Never derive the client URL from the internal URL** — they use different protocols and different hosts. Use two env vars:

1. `LIVEKIT_URL` — internal HTTP URL for backend-to-LiveKit API calls (e.g. `http://livekit:7880` inside Docker)
2. `LIVEKIT_CLIENT_URL` — external WebSocket URL that browsers use (e.g. `ws://localhost:7880` for local, `ws://10.93.26.177:7880` for VM deployment)

The backend token endpoint returns `LIVEKIT_CLIENT_URL` in the `url` field of `TokenResponse`. Frontend components must use this returned URL instead of hardcoding their own value.

### Frontend flow

Frontend components should **always use the URL from the backend token response**, not a hardcoded env var:

- **MatchControl CameraLinkButton**: `response.url` from `createLivekitTokenRequest()` → builds camera link URL
- **OverlayPreview**: `response.url` → stored in state → used in `<LiveKitRoom url={livekitUrl}>`
- **CameraClient**: reads `url` from URL search params (passed from CameraLinkButton) with `VITE_LIVEKIT_URL` as fallback

`VITE_LIVEKIT_URL` is kept as a **build-time fallback** only (for cases where token request fails). Never rely on it as the primary URL source.

### docker-compose.yml configuration

```yaml
backend:
  environment:
    - LIVEKIT_URL=http://livekit:7880          # internal Docker network
    - LIVEKIT_CLIENT_URL=ws://localhost:7880    # browser-facing URL
    - LIVEKIT_API_KEY=devkey
    - LIVEKIT_API_SECRET=devsecret

frontend:
  build:
    args:
      VITE_LIVEKIT_URL: "ws://localhost:7880"   # fallback only
```

**For VM deployment**: change `LIVEKIT_CLIENT_URL` and `VITE_LIVEKIT_URL` to `ws://<VM_IP>:7880` so remote browsers can reach LiveKit.

## Token flow

1. Frontend calls `POST /api/livekit/token` with `{room, identity, can_publish, can_subscribe}`
2. Backend generates LiveKit JWT using `livekit-server-sdk` (Python)
3. Response includes `{token, url, identity, room}` — `url` is `LIVEKIT_CLIENT_URL`
4. Frontend passes token + url to `LiveKitRoom` component or constructs camera link URL

**Token types:**
- Publisher (camera-client): `can_publish=true, can_subscribe=false`
- Subscriber (overlay): `can_publish=false, can_subscribe=true`

## Overlay config persistence

OverlayConfig is stored in SQLite as `overlay_configs` table (1:1 with `matches`, CASCADE on delete).

### Key pattern: `selected_player_ids` as JSON text

SQLite has no array type. Store `selected_player_ids` as a JSON-encoded string in a `Text` column (default `"[]"`). Serialize/deserialize at the router layer:

```python
# Write: list → JSON string
cfg.selected_player_ids = json.dumps(update_data.pop("selected_player_ids"))

# Read: JSON string → list
OverlayConfig(selected_player_ids=json.loads(cfg.selected_player_ids), ...)
```

### Lazy-create pattern

Configs are created on first access (GET/PATCH), not when the match is created. This avoids modifying other routers:

```python
async def _get_or_create_config(match_id: str, db: AsyncSession) -> OverlayConfigDB:
    result = await db.execute(
        select(OverlayConfigDB).where(OverlayConfigDB.match_id == match_id)
    )
    cfg = result.scalar_one_or_none()
    if cfg:
        return cfg
    cfg = OverlayConfigDB(match_id=match_id)
    db.add(cfg)
    await db.commit()
    await db.refresh(cfg)
    return cfg
```

### PATCH semantics

Partial update uses `model_dump(exclude_unset=True)` — only fields the client sent are overwritten. Handle `selected_player_ids` separately before `setattr` loop since it needs JSON serialization.

## LiveKitRoom architecture in overlay

**One LiveKitRoom at page level, multiple LiveKitCameraFrame instances inside it.** This avoids identity collision — if two subscriber components create separate rooms with the same identity, LiveKit disconnects the first.

```tsx
// OverlayPreview.tsx — correct pattern
<LiveKitRoom url={livekitUrl} token={livekitToken}>
  <LiveKitCameraFrame selectedIdentity={`match_${matchId}_${player.id}`} />
  <LiveKitCameraFrame selectedIdentity={`match_${matchId}_${otherPlayer.id}`} />
</LiveKitRoom>
```

**Never** render multiple standalone `<LiveKitVideo>` components (which each create their own room) on the same page for the same match — they would share the subscriber identity and disconnect each other.

## Identity alignment

Publisher identity in camera link must match subscriber `selectedIdentity` in overlay. Both use `match_${matchId}_${playerStatsId}` where `playerStatsId` is the UUID from `PlayerStats.id`.
