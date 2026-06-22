from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import MatchResponse, PlayerStatsResponse, OverlayData, OverlayConfig
from app.models_db import Match, PlayerStats
from app.services.dota_service import DotaService
from app.ws_manager import ws_manager
from sqlalchemy import select

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/dota", tags=["Dota 2 Integration"])

dota_service = DotaService()


class DotaSyncResponse:
    """Response schema for a Dota 2 match sync operation."""
    pass


@router.post("/sync-match", response_model=MatchResponse)
async def sync_match(
    dota_match_id: int,
    tournament_id: Optional[str] = None,
    home_team_name: str = "Radiant",
    away_team_name: str = "Dire",
    session: AsyncSession = Depends(get_db),
):
    """Fetch a Dota 2 match from OpenDota API and sync it into the local database.

    This endpoint triggers automatic statistics pull:
    - Match metadata (duration, winner, first blood time, scores)
    - All 10 player statistics (kills, deaths, assists, GPM, XPM, net worth, etc.)
    """
    try:
        match_obj = await dota_service.sync_match_to_db(
            dota_match_id=dota_match_id,
            session=session,
            tournament_id=tournament_id,
            home_team_name=home_team_name,
            away_team_name=away_team_name,
        )
        await session.commit()

        await ws_manager.broadcast_to_channel(
            f"tournament:{match_obj.tournament_id}", "dota_match_synced",
            MatchResponse(
                id=match_obj.id,
                home_team=match_obj.home_team,
                away_team=match_obj.away_team,
                home_score=match_obj.home_score,
                away_score=match_obj.away_score,
                status=match_obj.status,
                timer_seconds=match_obj.timer_seconds,
                sport=match_obj.sport,
                created_at=match_obj.created_at,
                start_time=match_obj.start_time,
                tournament_id=match_obj.tournament_id,
                bracket_id=match_obj.bracket_id,
                round_index=match_obj.round_index,
                round_name=match_obj.round_name,
                bracket_order=match_obj.bracket_order,
                next_match_id=match_obj.next_match_id,
                next_match_slot=match_obj.next_match_slot,
                duration=match_obj.duration,
                radiant_win=match_obj.radiant_win,
                dota_match_id=match_obj.dota_match_id,
                first_blood_time=match_obj.first_blood_time,
            ).model_dump()
        )
        await ws_manager.broadcast_to_channel(
            f"match:{match_obj.id}", "dota_match_synced",
            MatchResponse(
                id=match_obj.id,
                home_team=match_obj.home_team,
                away_team=match_obj.away_team,
                home_score=match_obj.home_score,
                away_score=match_obj.away_score,
                status=match_obj.status,
                timer_seconds=match_obj.timer_seconds,
                sport=match_obj.sport,
                created_at=match_obj.created_at,
                start_time=match_obj.start_time,
                tournament_id=match_obj.tournament_id,
                bracket_id=match_obj.bracket_id,
                round_index=match_obj.round_index,
                round_name=match_obj.round_name,
                bracket_order=match_obj.bracket_order,
                next_match_id=match_obj.next_match_id,
                next_match_slot=match_obj.next_match_slot,
                duration=match_obj.duration,
                radiant_win=match_obj.radiant_win,
                dota_match_id=match_obj.dota_match_id,
                first_blood_time=match_obj.first_blood_time,
            ).model_dump()
        )
    except Exception as e:
        await session.rollback()
        logger.error("Failed to sync Dota match %s: %s", dota_match_id, e)
        raise HTTPException(status_code=500, detail=f"Failed to sync match: {e}")

    return MatchResponse(
        id=match_obj.id,
        home_team=match_obj.home_team,
        away_team=match_obj.away_team,
        home_score=match_obj.home_score,
        away_score=match_obj.away_score,
        status=match_obj.status,
        timer_seconds=match_obj.timer_seconds,
        sport=match_obj.sport,
        created_at=match_obj.created_at,
        start_time=match_obj.start_time,
        tournament_id=match_obj.tournament_id,
        bracket_id=match_obj.bracket_id,
        round_index=match_obj.round_index,
        round_name=match_obj.round_name,
        bracket_order=match_obj.bracket_order,
        next_match_id=match_obj.next_match_id,
        next_match_slot=match_obj.next_match_slot,
        duration=match_obj.duration,
        radiant_win=match_obj.radiant_win,
        dota_match_id=match_obj.dota_match_id,
        first_blood_time=match_obj.first_blood_time,
    )


@router.get("/heroes")
async def get_heroes():
    """Return the Dota 2 hero mapping (id -> name)."""
    client = dota_service._client()
    try:
        await dota_service._ensure_hero_cache(client)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch heroes: {e}")
    finally:
        await client.aclose()
    return dota_service.hero_cache


@router.get("/match/{dota_match_id}/preview")
async def preview_match(dota_match_id: int):
    """Preview raw Dota 2 match data from OpenDota without syncing to DB."""
    try:
        return await dota_service.fetch_match(dota_match_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch match: {e}")


@router.get("/player/{account_id}/recent-matches")
async def get_player_recent_matches(account_id: int):
    """Fetch the last 20 matches for a Dota 2 player from OpenDota."""
    try:
        return await dota_service.fetch_player_recent_matches(account_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch player matches: {e}")
