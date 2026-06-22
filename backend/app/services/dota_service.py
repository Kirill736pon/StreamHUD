from __future__ import annotations

import os
import logging
from typing import Optional

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models_db import Match, PlayerStats
from app.database import async_session

logger = logging.getLogger(__name__)

OPENDOTA_BASE_URL = "https://api.opendota.com/api"

LANE_ROLE_MAP = {
    1: "Core (Safe Lane)",
    2: "Support",
    3: "Off Lane",
    4: "Jungle/Mid",
}


class DotaService:
    """Fetches match and player data from OpenDota API and syncs into local DB."""

    def __init__(self) -> None:
        self.api_key = os.getenv("OPENDOTA_API_KEY", "")
        self.hero_cache: dict[int, str] = {}

    def _client(self) -> httpx.AsyncClient:
        headers = {}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        return httpx.AsyncClient(base_url=OPENDOTA_BASE_URL, headers=headers, timeout=30.0)

    async def _ensure_hero_cache(self, client: httpx.AsyncClient) -> dict[int, str]:
        if self.hero_cache:
            return self.hero_cache
        resp = await client.get("/heroes")
        resp.raise_for_status()
        for hero in resp.json():
            self.hero_cache[hero["id"]] = hero["localized_name"] or hero["name"]
        return self.hero_cache

    async def fetch_match(self, dota_match_id: int) -> dict:
        """Fetch raw match data from OpenDota."""
        client = self._client()
        try:
            resp = await client.get(f"/matches/{dota_match_id}")
            resp.raise_for_status()
            return resp.json()
        finally:
            await client.aclose()

    async def fetch_player_recent_matches(self, account_id: int) -> list[dict]:
        """Fetch last 20 matches for a player from OpenDota."""
        client = self._client()
        try:
            resp = await client.get(f"/players/{account_id}/recentMatches")
            resp.raise_for_status()
            return resp.json()
        finally:
            await client.aclose()

    async def sync_match_to_db(
        self,
        dota_match_id: int,
        session: AsyncSession,
        tournament_id: Optional[str] = None,
        home_team_name: str = "Radiant",
        away_team_name: str = "Dire",
    ) -> Match:
        """Fetch a Dota 2 match from OpenDota and persist it + player stats to DB."""

        raw = await self.fetch_match(dota_match_id)
        client = self._client()
        heroes = await self._ensure_hero_cache(client)
        await client.aclose()

        match_id_str = str(dota_match_id)

        # Check if already synced
        existing = await session.execute(
            select(Match).where(Match.dota_match_id == match_id_str)
        )
        existing_match = existing.scalar_one_or_none()
        if existing_match:
            logger.info("Match %s already synced, updating", dota_match_id)
            # Update existing match fields
            existing_match.duration = raw.get("duration")
            existing_match.radiant_win = raw.get("radiant_win")
            existing_match.first_blood_time = raw.get("first_blood_time")
            existing_match.status = "finished"
            existing_match.home_score = raw.get("radiant_score", 0)
            existing_match.away_score = raw.get("dire_score", 0)
            existing_match.sport = "dota2"
            if tournament_id:
                existing_match.tournament_id = tournament_id

            # Delete old player stats and re-create
            for ps in existing_match.players:
                await session.delete(ps)

            match_obj = existing_match
        else:
            match_obj = Match(
                id=match_id_str,
                home_team=home_team_name,
                away_team=away_team_name,
                home_score=raw.get("radiant_score", 0),
                away_score=raw.get("dire_score", 0),
                sport="dota2",
                status="finished",
                duration=raw.get("duration"),
                radiant_win=raw.get("radiant_win"),
                dota_match_id=match_id_str,
                first_blood_time=raw.get("first_blood_time"),
                tournament_id=tournament_id,
            )
            session.add(match_obj)

        await session.flush()

        # Create player stats for each player
        for p in raw.get("players", []):
            hero_id = p.get("hero_id", 0)
            hero_name = heroes.get(hero_id, "Неизвестно")
            player_slot = p.get("player_slot", 0)
            team = "radiant" if player_slot < 128 else "dire"
            lane_role_val = p.get("lane_role")
            role_str = LANE_ROLE_MAP.get(lane_role_val, "Неизвестно") if lane_role_val else "Неизвестно"

            ps = PlayerStats(
                match_id=match_obj.id,
                player_name=str(p.get("account_id", player_slot)),
                team=team,
                role=role_str,
                hero_id=hero_id,
                hero_name=hero_name,
                player_slot=player_slot,
                lane_role=lane_role_val,
                kills=p.get("kills", 0),
                deaths=p.get("deaths", 0),
                assists=p.get("assists", 0),
                level=p.get("level"),
                gold_per_min=p.get("gold_per_min"),
                xp_per_min=p.get("xp_per_min"),
                net_worth=p.get("net_worth"),
                last_hits=p.get("last_hits"),
                denies=p.get("denies"),
                hero_damage=p.get("hero_damage"),
                tower_damage=p.get("tower_damage"),
                hero_healing=p.get("hero_healing"),
            )
            session.add(ps)

        await session.flush()
        return match_obj
