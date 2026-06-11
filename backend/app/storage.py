from typing import Optional
from datetime import datetime
import uuid


# --- In-memory stores ---

class MatchStore:
    def __init__(self):
        self._matches: dict[str, dict] = {}

    def create(self, data: dict) -> dict:
        match_id = str(uuid.uuid4())
        match = {
            "id": match_id,
            **data,
            "home_score": 0,
            "away_score": 0,
            "status": "scheduled",
            "timer_seconds": 0,
            "created_at": datetime.utcnow().isoformat(),
        }
        self._matches[match_id] = match
        return match

    def get_all(self) -> list[dict]:
        return list(self._matches.values())

    def get_by_id(self, match_id: str) -> Optional[dict]:
        return self._matches.get(match_id)

    def update(self, match_id: str, data: dict) -> Optional[dict]:
        if match_id not in self._matches:
            return None
        self._matches[match_id].update({k: v for k, v in data.items() if v is not None})
        return self._matches[match_id]

    def delete(self, match_id: str) -> bool:
        return self._matches.pop(match_id, None) is not None


class PlayerStatsStore:
    def __init__(self):
        self._stats: dict[str, dict] = {}

    def create(self, data: dict) -> dict:
        stat_id = str(uuid.uuid4())
        stat = {"id": stat_id, **data}
        self._stats[stat_id] = stat
        return stat

    def get_by_match(self, match_id: str) -> list[dict]:
        return [s for s in self._stats.values() if s["match_id"] == match_id]

    def get_by_id(self, stat_id: str) -> Optional[dict]:
        return self._stats.get(stat_id)

    def update(self, stat_id: str, data: dict) -> Optional[dict]:
        if stat_id not in self._stats:
            return None
        self._stats[stat_id].update({k: v for k, v in data.items() if v is not None})
        return self._stats[stat_id]

    def delete(self, stat_id: str) -> bool:
        return self._stats.pop(stat_id, None) is not None


class OverlayStore:
    def __init__(self):
        self._configs: dict[str, dict] = {}

    def get_config(self, match_id: str) -> dict:
        if match_id not in self._configs:
            self._configs[match_id] = {
                "show_score": True,
                "show_timer": True,
                "show_player_stats": False,
                "selected_player_ids": [],
            }
        return self._configs[match_id]

    def update_config(self, match_id: str, data: dict) -> dict:
        config = self.get_config(match_id)
        config.update(data)
        return config


# --- Singleton instances ---

match_store = MatchStore()
player_stats_store = PlayerStatsStore()
overlay_store = OverlayStore()
