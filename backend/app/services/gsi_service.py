from __future__ import annotations

import logging
import time
from typing import Any

logger = logging.getLogger(__name__)

GSI_TIMEOUT_SECONDS = 60.0


def _coalesce(value: Any, fallback: Any = None) -> Any:
    return fallback if value is None else value


class GsiService:
    """Accumulates incremental Game State Integration updates from Dota 2.

    GSI sends partial JSON payloads — each POST contains only fields that
    changed since the last update.  This service merges those deltas into a
    full in-memory state dict so that the overlay always has a complete picture.
    """

    def __init__(self) -> None:
        self._state: dict[str, Any] = {}
        self._last_update_ts: float = 0.0
        self._last_incoming_summary: dict[str, Any] = {}
        self._last_outgoing_summary: dict[str, Any] = {}
        self._last_logged_signature: str = ""
        self._last_log_ts: float = 0.0

    def merge_update(self, data: dict[str, Any]) -> dict[str, Any]:
        """Merge an incremental GSI payload into the accumulated state."""
        self._deep_merge(self._state, data)
        self._last_update_ts = time.time()
        self._last_incoming_summary = self._build_state_summary(data)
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
            "player_slot": _coalesce(player.get("player_slot"), player.get("slot")),
            "hero_id": _coalesce(player.get("hero_id"), hero.get("id")),
            "hero_name": player.get("hero_name") or hero.get("name"),
            "kills": player.get("kills"),
            "deaths": player.get("deaths"),
            "assists": player.get("assists"),
            "net_worth": _coalesce(player.get("net_worth"), player.get("gold")),
            "last_hits": player.get("last_hits"),
        }

    def get_debug_snapshot(self) -> dict[str, Any]:
        now = time.time()

        return {
            "connected": self.is_connected(),
            "last_update_ts": self._last_update_ts or None,
            "seconds_since_update": round(now - self._last_update_ts, 2)
            if self._last_update_ts
            else None,
            "incoming_payload": self._last_incoming_summary,
            "outgoing_payload": self._last_outgoing_summary,
            "current_state": self._build_state_summary(self._state),
        }

    def record_outgoing_payload(self, payload: dict[str, Any]) -> None:
        self._last_outgoing_summary = {
            "nickname": payload.get("nickname"),
            "connected": payload.get("connected"),
            "observed_player": payload.get("observed_player"),
            "state": self._build_state_summary(payload.get("state", {})),
        }
        self._log_outgoing_summary()

    def _get_observed_player(self) -> dict[str, Any]:
        player = self._state.get("player", {})
        allplayers = self._state.get("allplayers", {})

        if not isinstance(allplayers, dict) or not allplayers:
            return player

        current_slot = _coalesce(player.get("player_slot"), player.get("slot"))
        hero = self._state.get("hero", {})
        current_hero_id = hero.get("id")
        current_hero_name = self._normalize_hero_name(hero.get("name"))

        # In observer mode the top-level player can stay tied to the local client,
        # while top-level hero follows the camera target. Prefer hero matching first.
        for candidate in allplayers.values():
            if not isinstance(candidate, dict):
                continue

            candidate_hero_id = candidate.get("hero_id")
            candidate_hero_name = self._normalize_hero_name(candidate.get("hero_name"))

            hero_matches = (
                current_hero_id is not None
                and candidate_hero_id == current_hero_id
            ) or (
                bool(current_hero_name)
                and candidate_hero_name == current_hero_name
            )

            if hero_matches:
                return candidate

        for slot_key, candidate in allplayers.items():
            if not isinstance(candidate, dict):
                continue

            candidate_slot = _coalesce(candidate.get("player_slot"), candidate.get("slot"))
            slot_key_number = self._parse_player_slot_key(slot_key)
            if (
                current_slot is not None
                and (
                    candidate_slot == current_slot
                    or slot_key_number == current_slot
                    or self._normalize_token(slot_key) == self._normalize_token(current_slot)
                )
            ):
                return candidate

        return player

    def is_connected(self) -> bool:
        return (time.time() - self._last_update_ts) < GSI_TIMEOUT_SECONDS

    def reset(self) -> None:
        self._state.clear()
        self._last_update_ts = 0.0
        self._last_incoming_summary = {}
        self._last_outgoing_summary = {}
        self._last_logged_signature = ""
        self._last_log_ts = 0.0

    def _deep_merge(self, target: dict, source: dict) -> None:
        for key, value in source.items():
            if key in target and isinstance(target[key], dict) and isinstance(value, dict):
                self._deep_merge(target[key], value)
            else:
                target[key] = value

    def _normalize_token(self, value: Any) -> str:
        return str(value or "").strip().lower()

    def _normalize_team(self, value: Any) -> str:
        token = self._normalize_token(value)

        if "radiant" in token or token == "home" or token == "2":
            return "radiant"
        if "dire" in token or token == "away" or token == "3":
            return "dire"

        return token

    def _normalize_hero_name(self, value: Any) -> str:
        return (
            self._normalize_token(value)
            .removeprefix("npc_dota_hero_")
            .replace("_", " ")
        )

    def _parse_player_slot_key(self, value: Any) -> int | None:
        token = self._normalize_token(value)
        digits = "".join(char for char in token if char.isdigit())

        if not digits:
            return None

        return int(digits)

    def _build_state_summary(self, state: Any) -> dict[str, Any]:
        if not isinstance(state, dict):
            return {}

        player = state.get("player", {})
        hero = state.get("hero", {})
        game_map = state.get("map", {})
        provider = state.get("provider", {})
        allplayers = state.get("allplayers", {})

        return {
            "keys": list(state.keys()),
            "provider": self._pick_fields(provider, ["name", "appid", "version"]),
            "map": self._pick_fields(
                game_map,
                [
                    "name",
                    "matchid",
                    "game_state",
                    "clock_time",
                    "radiant_score",
                    "dire_score",
                ],
            ),
            "top_level_player": self._pick_fields(
                player,
                ["name", "team", "team_name", "player_slot", "slot", "steamid", "accountid"],
            ),
            "top_level_hero": self._pick_fields(hero, ["id", "name", "level"]),
            "allplayers_count": len(allplayers) if isinstance(allplayers, dict) else 0,
            "allplayers": self._summarize_allplayers(allplayers),
        }

    def _pick_fields(self, value: Any, fields: list[str]) -> dict[str, Any]:
        if not isinstance(value, dict):
            return {}

        return {field: value.get(field) for field in fields if value.get(field) is not None}

    def _summarize_allplayers(self, value: Any) -> list[dict[str, Any]]:
        if not isinstance(value, dict):
            return []

        players: list[dict[str, Any]] = []

        for slot_key, player in value.items():
            if not isinstance(player, dict):
                continue

            players.append(
                {
                    "key": slot_key,
                    "name": player.get("name"),
                    "team": player.get("team") or player.get("team_name"),
                    "slot": _coalesce(player.get("player_slot"), player.get("slot")),
                    "hero_id": player.get("hero_id"),
                    "hero_name": player.get("hero_name"),
                }
            )

        return players

    def _log_outgoing_summary(self) -> None:
        observed = self._last_outgoing_summary.get("observed_player") or {}
        state = self._last_outgoing_summary.get("state") or {}
        top_player = state.get("top_level_player") or {}
        top_hero = state.get("top_level_hero") or {}

        signature = "|".join(
            [
                str(observed.get("nickname")),
                str(observed.get("hero_name")),
                str(observed.get("team")),
                str(observed.get("player_slot")),
                str(top_player.get("name")),
                str(top_hero.get("name")),
            ]
        )
        now = time.time()

        if signature == self._last_logged_signature and now - self._last_log_ts < 5:
            return

        self._last_logged_signature = signature
        self._last_log_ts = now

        logger.info(
            "GSI outgoing -> site: observed=%s hero=%s team=%s slot=%s | "
            "top_player=%s top_hero=%s allplayers=%s connected=%s",
            observed.get("nickname"),
            observed.get("hero_name"),
            observed.get("team"),
            observed.get("player_slot"),
            top_player.get("name"),
            top_hero.get("name"),
            state.get("allplayers_count"),
            self._last_outgoing_summary.get("connected"),
        )


gsi_service = GsiService()
