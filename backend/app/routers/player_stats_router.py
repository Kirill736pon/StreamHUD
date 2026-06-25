from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import PlayerStatsCreate, PlayerStatsUpdate, PlayerStatsResponse
from app.models_db import PlayerStats, Match
from app.database import get_db
from app.ws_manager import ws_manager

router = APIRouter(prefix="/api/matches/{match_id}/players", tags=["players"])
profile_router = APIRouter(prefix="/api/players", tags=["players"])


def _to_response(ps: PlayerStats) -> PlayerStatsResponse:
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


def _legacy_stat(value: int | None) -> int:
    return value if value is not None else 0


async def _check_match(match_id: str, db: AsyncSession):
    result = await db.execute(select(Match).where(Match.id == match_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Match not found")


@router.get("", response_model=list[PlayerStatsResponse])
async def list_players(match_id: str, db: AsyncSession = Depends(get_db)):
    await _check_match(match_id, db)
    result = await db.execute(
        select(PlayerStats).where(PlayerStats.match_id == match_id)
    )
    return [_to_response(p) for p in result.scalars().all()]


@router.post("", response_model=PlayerStatsResponse, status_code=201)
async def create_player(
    match_id: str, data: PlayerStatsCreate, db: AsyncSession = Depends(get_db)
):
    await _check_match(match_id, db)

    if data.match_id and data.match_id != match_id:
        raise HTTPException(status_code=400, detail="match_id mismatch")

    stats = PlayerStats(
        match_id=match_id,
        player_name=data.player_name,
        team=data.team,
        role=data.role,
        hero_id=data.hero_id,
        hero_name=data.hero_name,
        player_slot=data.player_slot,
        lane_role=data.lane_role,
        kills=data.kills,
        deaths=data.deaths,
        assists=data.assists,
        level=data.level,
        gold_per_min=data.gold_per_min,
        xp_per_min=data.xp_per_min,
        net_worth=data.net_worth,
        last_hits=data.last_hits,
        denies=data.denies,
        hero_damage=data.hero_damage,
        tower_damage=data.tower_damage,
        hero_healing=data.hero_healing,
        goals=_legacy_stat(data.goals),
        yellow_cards=_legacy_stat(data.yellow_cards),
        red_cards=_legacy_stat(data.red_cards),
        shots=_legacy_stat(data.shots),
        shots_on_target=_legacy_stat(data.shots_on_target),
    )
    db.add(stats)
    await db.commit()
    await db.refresh(stats)
    response = _to_response(stats)

    await ws_manager.broadcast_to_channel(
        f"match:{match_id}", "player_created", response.model_dump()
    )

    return response


@router.get("/{player_id}", response_model=PlayerStatsResponse)
async def get_player(
    match_id: str, player_id: str, db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(PlayerStats).where(PlayerStats.id == player_id))
    stats = result.scalar_one_or_none()

    if not stats or stats.match_id != match_id:
        raise HTTPException(status_code=404, detail="Player not found")
    return _to_response(stats)


@router.patch("/{player_id}", response_model=PlayerStatsResponse)
async def update_player(
    match_id: str,
    player_id: str,
    data: PlayerStatsUpdate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(PlayerStats).where(PlayerStats.id == player_id))
    stats = result.scalar_one_or_none()

    if not stats or stats.match_id != match_id:
        raise HTTPException(status_code=404, detail="Player not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(stats, key, value)

    await db.commit()
    await db.refresh(stats)
    response = _to_response(stats)

    await ws_manager.broadcast_to_channel(
        f"match:{match_id}", "player_updated", response.model_dump()
    )

    return response


@router.delete("/{player_id}", status_code=204)
async def delete_player(
    match_id: str, player_id: str, db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(PlayerStats).where(PlayerStats.id == player_id))
    stats = result.scalar_one_or_none()

    if not stats or stats.match_id != match_id:
        raise HTTPException(status_code=404, detail="Player not found")

    await db.delete(stats)
    await db.commit()

    await ws_manager.broadcast_to_channel(
        f"match:{match_id}", "player_deleted", {"id": player_id}
    )


@profile_router.get("/{player_id}", response_model=PlayerStatsResponse)
async def get_player_profile(player_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(PlayerStats).where(PlayerStats.id == player_id))
    stats = result.scalar_one_or_none()

    if not stats:
        raise HTTPException(status_code=404, detail="Player not found")

    return _to_response(stats)
