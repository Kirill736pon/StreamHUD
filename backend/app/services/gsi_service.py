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
        """Extract the currently observed player's display name."""
        player_name = self._get_observed_player().get("name")
        if player_name:
            return player_name

        return None

    def get_observed_player(self) -> dict[str, Any]:
        player = self._get_observed_player()
        hero = self._state.get("hero", {})

        return {
            "nickname": self.get_nickname(),
            "steamid": player.get("steamid"),
            "accountid": player.get("accountid"),
            "team": player.get("team") or player.get("team_name"),
            "player_slot": player.get("player_slot") or player.get("slot"),
            "hero_id": player.get("hero_id") or hero.get("id"),
            "hero_name": player.get("hero_name") or hero.get("name"),
            "kills": player.get("kills"),
            "deaths": player.get("deaths"),
            "assists": player.get("assists"),
            "net_worth": player.get("net_worth") or player.get("gold"),
            "last_hits": player.get("last_hits"),
        }

    def _get_observed_player(self) -> dict[str, Any]:
        player = self._state.get("player", {})
        allplayers = self._state.get("allplayers", {})

        if not isinstance(allplayers, dict) or not allplayers:
            return player

        current_slot = player.get("player_slot") or player.get("slot")
        current_team = self._normalize_token(player.get("team"))
        hero = self._state.get("hero", {})
        current_hero_id = hero.get("id")
        current_hero_name = self._normalize_hero_name(hero.get("name"))

        for slot_key, candidate in allplayers.items():
            if not isinstance(candidate, dict):
                continue

            candidate_slot = candidate.get("player_slot") or candidate.get("slot")
            if (
                current_slot is not None
                and (
                    candidate_slot == current_slot
                    or self._normalize_token(slot_key) == self._normalize_token(current_slot)
                )
            ):
                return candidate

        for candidate in allplayers.values():
            if not isinstance(candidate, dict):
                continue

            candidate_team = self._normalize_token(
                candidate.get("team") or candidate.get("team_name")
            )
            candidate_hero_id = candidate.get("hero_id")
            candidate_hero_name = self._normalize_hero_name(candidate.get("hero_name"))

            hero_matches = (
                current_hero_id is not None
                and candidate_hero_id == current_hero_id
            ) or (
                bool(current_hero_name)
                and candidate_hero_name == current_hero_name
            )
            team_matches = not current_team or not candidate_team or candidate_team == current_team

            if hero_matches and team_matches:
                return candidate

        return player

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

    def _normalize_token(self, value: Any) -> str:
        return str(value or "").strip().lower()

    def _normalize_hero_name(self, value: Any) -> str:
        return (
            self._normalize_token(value)
            .removeprefix("npc_dota_hero_")
            .replace("_", " ")
        )


gsi_service = GsiService()
