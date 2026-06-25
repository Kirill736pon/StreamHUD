from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import ScoreUpdate, TimerUpdate, MatchResponse
from app.models_db import Match
from app.database import get_db
from app.ws_manager import ws_manager

router = APIRouter(prefix="/api/matches/{match_id}/game", tags=["game"])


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


async def _get_match(match_id: str, db: AsyncSession) -> Match:
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    return match


@router.get("", response_model=MatchResponse)
async def get_game_state(match_id: str, db: AsyncSession = Depends(get_db)):
    return _match_to_response(await _get_match(match_id, db))


@router.patch("/score", response_model=MatchResponse)
async def update_score(
    match_id: str, data: ScoreUpdate, db: AsyncSession = Depends(get_db)
):
    match = await _get_match(match_id, db)

    if data.home_score is not None:
        match.home_score = data.home_score
    if data.away_score is not None:
        match.away_score = data.away_score

    await db.commit()
    await db.refresh(match)
    response = _match_to_response(match)

    await ws_manager.broadcast_to_channel(
        f"match:{match_id}", "score_updated", response.model_dump()
    )
    await ws_manager.broadcast_to_channel(
        f"tournament:{match.tournament_id}", "score_updated", response.model_dump()
    )

    return response


@router.patch("/timer", response_model=MatchResponse)
async def update_timer(
    match_id: str, data: TimerUpdate, db: AsyncSession = Depends(get_db)
):
    match = await _get_match(match_id, db)

    if data.action == "start":
        match.status = "live"
    elif data.action == "pause":
        match.status = "paused"
    elif data.action == "reset":
        match.timer_seconds = 0
    elif data.action == "set" and data.seconds is not None:
        match.timer_seconds = data.seconds

    await db.commit()
    await db.refresh(match)
    response = _match_to_response(match)

    await ws_manager.broadcast_to_channel(
        f"match:{match_id}", "timer_updated", response.model_dump()
    )
    await ws_manager.broadcast_to_channel(
        f"tournament:{match.tournament_id}", "timer_updated", response.model_dump()
    )

    return response
