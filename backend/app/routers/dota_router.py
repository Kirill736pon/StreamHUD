from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter, Request

from app.services.gsi_service import gsi_service
from app.ws_manager import ws_manager

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/dota", tags=["Dota 2 GSI"])


@router.post("/gsi")
async def gsi_webhook(request: Request):
    """Receive an incremental Game State Integration update from Dota 2.

    Dota 2 sends POST requests to this endpoint every 0.1–0.5 seconds
    (configured in gamestate_integration_streamhud.cfg).  Each payload
    contains only the fields that changed since the previous update.

    The service merges these deltas into a full in-memory state and
    broadcasts the nickname via WebSocket so the HUD overlay updates
    in real time.
    """
    try:
        data: dict[str, Any] = await request.json()
    except Exception:
        logger.warning("GSI POST: failed to parse JSON body")
        return {"status": "error", "detail": "invalid JSON"}

    state = gsi_service.merge_update(data)
    nickname = gsi_service.get_nickname()

    payload = {
        "nickname": nickname,
        "connected": gsi_service.is_connected(),
        "observed_player": gsi_service.get_observed_player(),
        "state": state,
    }
    gsi_service.record_outgoing_payload(payload)

    await ws_manager.broadcast_to_channel("gsi", "dota_gsi_update", payload)

    return {"status": "ok"}


@router.get("/gsi/state")
async def get_gsi_state():
    """Return the current accumulated GSI state (for polling fallback)."""
    return gsi_service.get_state()


@router.get("/gsi/status")
async def get_gsi_status():
    """Return GSI connection status and current player nickname."""
    return {
        "connected": gsi_service.is_connected(),
        "nickname": gsi_service.get_nickname(),
        "observed_player": gsi_service.get_observed_player(),
        "state": gsi_service.get_state(),
    }


@router.get("/gsi/debug")
async def get_gsi_debug():
    """Return compact diagnostics for the latest Dota 2 GSI update."""
    return gsi_service.get_debug_snapshot()
