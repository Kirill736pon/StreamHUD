from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import MatchCreate, MatchUpdate, MatchResponse
from app.models_db import Match
from app.database import get_db

router = APIRouter(prefix="/api/matches", tags=["matches"])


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
        tournament_id=m.tournament_id,
        bracket_id=m.bracket_id,
        round_index=m.round_index,
        round_name=m.round_name,
        bracket_order=m.bracket_order,
        next_match_id=m.next_match_id,
        next_match_slot=m.next_match_slot,
    )


@router.get("", response_model=list[MatchResponse])
async def list_matches(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Match).order_by(Match.created_at.desc()))
    return [_match_to_response(m) for m in result.scalars().all()]


@router.post("", response_model=MatchResponse, status_code=201)
async def create_match(data: MatchCreate, db: AsyncSession = Depends(get_db)):
    match = Match(
        home_team=data.home_team,
        away_team=data.away_team,
        sport=data.sport,
        start_time=data.start_time,
    )
    db.add(match)
    await db.commit()
    await db.refresh(match)
    return _match_to_response(match)


@router.get("/{match_id}", response_model=MatchResponse)
async def get_match(match_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    return _match_to_response(match)


@router.patch("/{match_id}", response_model=MatchResponse)
async def update_match(
    match_id: str, data: MatchUpdate, db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(match, key, value)

    await db.commit()
    await db.refresh(match)
    return _match_to_response(match)


@router.delete("/{match_id}", status_code=204)
async def delete_match(match_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    await db.delete(match)
    await db.commit()