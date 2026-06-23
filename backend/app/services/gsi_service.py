from __future__ import annotations

import logging
import time
from typing import Any

logger = logging.getLogger(__name__)

GSI_TIMEOUT_SECONDS = 60.0


class GsiService:
    """Accumulates incremental Game State Integration updates from Dota 2.

    GSI sends partial JSON payloads — each POST contains only fields that
    changed since the last update.  This service merges those deltas into a
    full in-memory state dict so that the overlay always has a complete picture.
    """

    def __init__(self) -> None:
        self._state: dict[str, Any] = {}
        self._last_update_ts: float = 0.0

    def merge_update(self, data: dict[str, Any]) -> dict[str, Any]:
        """Merge an incremental GSI payload into the accumulated state."""
        self._deep_merge(self._state, data)
        self._last_update_ts = time.time()
        logger.debug("GSI state updated, current keys: %s", list(self._state.keys()))
        return self._state

    def get_state(self) -> dict[str, Any]:
        return self._state

    def get_nickname(self) -> str | None:
        """Extract the Steam display name from the GSI state.

        GSI provides ``provider.name`` (the Steam name of the machine owner)
        and ``player.name`` (the name of the currently observed player).
        ``player.name`` is preferred when spectating because it reflects the
        active player on screen.
        """
        player_name = self._state.get("player", {}).get("name")
        if player_name:
            return player_name

        provider_name = self._state.get("provider", {}).get("name")
        if provider_name:
            return provider_name

        return None

    def get_observed_player(self) -> dict[str, Any]:
        player = self._state.get("player", {})
        hero = self._state.get("hero", {})

        return {
            "nickname": self.get_nickname(),
            "steamid": player.get("steamid"),
            "accountid": player.get("accountid"),
            "team": player.get("team"),
            "player_slot": player.get("player_slot") or player.get("slot"),
            "hero_id": hero.get("id"),
            "hero_name": hero.get("name"),
            "kills": player.get("kills"),
            "deaths": player.get("deaths"),
            "assists": player.get("assists"),
            "net_worth": player.get("net_worth") or player.get("gold"),
            "last_hits": player.get("last_hits"),
        }

    def is_connected(self) -> bool:
        return (time.time() - self._last_update_ts) < GSI_TIMEOUT_SECONDS

    def reset(self) -> None:
        self._state.clear()
        self._last_update_ts = 0.0

    def _deep_merge(self, target: dict, source: dict) -> None:
        for key, value in source.items():
            if key in target and isinstance(target[key], dict) and isinstance(value, dict):
                self._deep_merge(target[key], value)
            else:
                target[key] = value


gsi_service = GsiService()
