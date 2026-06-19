from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import PlayerStatsCreate, PlayerStatsUpdate, PlayerStatsResponse
from app.models_db import PlayerStats, Match
from app.database import get_db

router = APIRouter(prefix="/api/matches/{match_id}/players", tags=["players"])
profile_router = APIRouter(prefix="/api/players", tags=["players"])


def _to_response(ps: PlayerStats) -> PlayerStatsResponse:
    return PlayerStatsResponse(
        id=ps.id,
        match_id=ps.match_id,
        player_name=ps.player_name,
        team=ps.team,
        role=ps.role,
        hero=ps.hero,
        goals=ps.goals,
        assists=ps.assists,
        yellow_cards=ps.yellow_cards,
        red_cards=ps.red_cards,
        shots=ps.shots,
        shots_on_target=ps.shots_on_target,
    )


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
        hero=data.hero,
        goals=data.goals,
        assists=data.assists,
        yellow_cards=data.yellow_cards,
        red_cards=data.red_cards,
        shots=data.shots,
        shots_on_target=data.shots_on_target,
    )
    db.add(stats)
    await db.commit()
    await db.refresh(stats)
    return _to_response(stats)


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
    return _to_response(stats)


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


@profile_router.get("/{player_id}", response_model=PlayerStatsResponse)
async def get_player_profile(player_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(PlayerStats).where(PlayerStats.id == player_id))
    stats = result.scalar_one_or_none()

    if not stats:
        raise HTTPException(status_code=404, detail="Player not found")

    return _to_response(stats)
