from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import OverlayConfig, OverlayData, MatchResponse, PlayerStatsResponse
from app.models_db import Match, PlayerStats
from app.database import get_db
from app.ws_manager import ws_manager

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
        stage_type=m.stage_type,
        group_name=m.group_name,
        created_at=m.created_at,
        start_time=m.start_time,
        tournament_id=m.tournament_id,
        bracket_id=m.bracket_id,
        template_slot_key=m.template_slot_key,
        round_index=m.round_index,
        round_name=m.round_name,
        bracket_order=m.bracket_order,
        next_match_id=m.next_match_id,
        next_match_slot=m.next_match_slot,
        duration=m.duration,
        radiant_win=m.radiant_win,
        home_kills=m.home_kills,
        away_kills=m.away_kills,
        dota_match_id=m.dota_match_id,
        first_blood_time=m.first_blood_time,
    )


def _player_to_response(ps: PlayerStats) -> PlayerStatsResponse:
    return PlayerStatsResponse(
        id=ps.id,
        match_id=ps.match_id,
        player_name=ps.player_name,
        team=ps.team,
        role=ps.role,
        hero_id=ps.hero_id,
        hero_name=ps.hero_name,
        player_slot=ps.player_slot,
        lane_role=ps.lane_role,
        kills=ps.kills,
        deaths=ps.deaths,
        assists=ps.assists,
        level=ps.level,
        gold_per_min=ps.gold_per_min,
        xp_per_min=ps.xp_per_min,
        net_worth=ps.net_worth,
        last_hits=ps.last_hits,
        denies=ps.denies,
        hero_damage=ps.hero_damage,
        tower_damage=ps.tower_damage,
        hero_healing=ps.hero_healing,
        goals=ps.goals,
        yellow_cards=ps.yellow_cards,
        red_cards=ps.red_cards,
        shots=ps.shots,
        shots_on_target=ps.shots_on_target,
    )


DEFAULT_OVERLAY_CONFIG = {
    "show_score": True,
    "show_timer": True,
    "show_player_stats": True,
    "selected_player_ids": [],
    "home_camera_url": "",
    "away_camera_url": "",
    "player_camera_urls": {},
    "caster_camera_url": "",
    "waiting_stage_label": "",
    "waiting_timer_seconds": None,
    "theme": "red",
    "selected_player_id": "radiant-1",
    "selected_stats_mode": "full",
    "show_webcams": True,
    "hud_mode": "full",
}

# In-memory overlay configs for MVP.
# This is shared by browser and OBS while backend is running.
_overlay_configs: dict[str, dict] = {}


def _get_config(match_id: str) -> dict:
    if match_id not in _overlay_configs:
        _overlay_configs[match_id] = DEFAULT_OVERLAY_CONFIG.copy()

    return _overlay_configs[match_id]


async def _get_match_or_404(match_id: str, db: AsyncSession) -> Match:
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()

    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    return match


@router.get("", response_model=OverlayData)
async def get_overlay(match_id: str, db: AsyncSession = Depends(get_db)):
    match = await _get_match_or_404(match_id, db)
    config = _get_config(match_id)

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


@router.get("/config", response_model=OverlayConfig)
async def get_overlay_config(match_id: str, db: AsyncSession = Depends(get_db)):
    await _get_match_or_404(match_id, db)
    return OverlayConfig(**_get_config(match_id))


@router.patch("/config", response_model=OverlayConfig)
async def update_overlay_config(
    match_id: str, data: OverlayConfig, db: AsyncSession = Depends(get_db)
):
    await _get_match_or_404(match_id, db)

    config = _get_config(match_id)
    config.update(data.model_dump(exclude_unset=True))
    _overlay_configs[match_id] = config

    await ws_manager.broadcast_to_channel(
        f"match:{match_id}", "overlay_config_updated", OverlayConfig(**config).model_dump()
    )

    return OverlayConfig(**config)
