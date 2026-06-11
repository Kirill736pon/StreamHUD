from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import OverlayConfig, OverlayData, MatchResponse, PlayerStatsResponse
from app.models_db import Match, PlayerStats
from app.database import get_db

router = APIRouter(prefix="/api/matches/{match_id}/overlay", tags=["overlay"])


def _match_to_response(m: Match) -> MatchResponse:
    return MatchResponse(
        id=m.id,
        home_team=m.home_team,
        away_team=m.away_team,
        home_score=m.home_score,
        away_score=m.away_score,
        status=m.status,
        timer_seconds=m.timer_seconds,
        sport=m.sport,
        created_at=m.created_at,
        start_time=m.start_time,
    )


def _player_to_response(ps: PlayerStats) -> PlayerStatsResponse:
    return PlayerStatsResponse(
        id=ps.id,
        match_id=ps.match_id,
        player_name=ps.player_name,
        team=ps.team,
        goals=ps.goals,
        assists=ps.assists,
        yellow_cards=ps.yellow_cards,
        red_cards=ps.red_cards,
        shots=ps.shots,
        shots_on_target=ps.shots_on_target,
    )


# In-memory overlay configs (per match_id)
_overlay_configs: dict[str, dict] = {}


@router.get("", response_model=OverlayData)
async def get_overlay(match_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()

    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    config = _overlay_configs.get(match_id, {
        "show_score": True,
        "show_timer": True,
        "show_player_stats": False,
        "selected_player_ids": [],
    })

    player_result = await db.execute(
        select(PlayerStats).where(PlayerStats.match_id == match_id)
    )
    players = list(player_result.scalars().all())

    if config.get("selected_player_ids"):
        selected = set(config["selected_player_ids"])
        players = [p for p in players if p.id in selected]

    return OverlayData(
        match=_match_to_response(match),
        overlay_config=OverlayConfig(**config),
        player_stats=[_player_to_response(p) for p in players],
    )


@router.patch("/config", response_model=OverlayConfig)
async def update_overlay_config(
    match_id: str, data: OverlayConfig, db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()

    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    config = _overlay_configs.get(match_id, {
        "show_score": True,
        "show_timer": True,
        "show_player_stats": False,
        "selected_player_ids": [],
    })
    config.update(data.model_dump(exclude_unset=True))
    _overlay_configs[match_id] = config

    return OverlayConfig(**config)