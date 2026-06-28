import uuid
from typing import Optional

from fastapi import APIRouter, HTTPException, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import DotaMatchResultUpdate, MatchCreate, MatchUpdate, MatchResponse
from app.models_db import Match, Team, Tournament
from app.database import get_db
from app.ws_manager import ws_manager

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


@router.get("", response_model=list[MatchResponse])
async def list_matches(
    tournament_id: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    query = select(Match)

    if tournament_id:
        query = query.where(Match.tournament_id == tournament_id)

    result = await db.execute(
        query.order_by(
            Match.round_index.asc().nulls_last(),
            Match.bracket_order.asc().nulls_last(),
            Match.created_at.desc(),
        )
    )
    return [_match_to_response(m) for m in result.scalars().all()]


@router.post("", response_model=MatchResponse, status_code=201)
async def create_match(data: MatchCreate, db: AsyncSession = Depends(get_db)):
    home_team = data.home_team.strip()
    away_team = data.away_team.strip()

    if not home_team or not away_team:
        raise HTTPException(status_code=400, detail="Both teams are required")

    if home_team.lower() == away_team.lower():
        raise HTTPException(status_code=400, detail="Teams must be different")

    tournament = None
    home_team_id = None
    away_team_id = None
    next_order = 1

    if data.tournament_id:
        tournament = await db.get(Tournament, data.tournament_id)

        if not tournament:
            raise HTTPException(status_code=404, detail="Tournament not found")

        teams_result = await db.execute(
            select(Team).where(Team.tournament_id == data.tournament_id)
        )
        teams_by_name = {
            team.name.strip().lower(): team for team in teams_result.scalars().all()
        }

        home_team_record = teams_by_name.get(home_team.lower())
        away_team_record = teams_by_name.get(away_team.lower())
        home_team_id = home_team_record.id if home_team_record else None
        away_team_id = away_team_record.id if away_team_record else None

        existing_matches_result = await db.execute(
            select(Match).where(Match.tournament_id == data.tournament_id)
        )
        next_order = len(existing_matches_result.scalars().all()) + 1

    match = Match(
        id=f"match-{uuid.uuid4().hex[:12]}",
        tournament_id=data.tournament_id,
        home_team_id=home_team_id,
        away_team_id=away_team_id,
        home_team=home_team,
        away_team=away_team,
        sport=data.sport.strip() or tournament.sport if tournament else data.sport.strip() or "football",
        stage_type=(data.stage_type or "group").strip() or "group",
        group_name=(data.group_name or "").strip() or None,
        start_time=data.start_time,
        round_index=1,
        round_name=(data.round_name or "").strip() or "Custom match",
        bracket_order=next_order,
    )
    db.add(match)
    await db.commit()
    await db.refresh(match)
    response = _match_to_response(match)

    await ws_manager.broadcast_to_channel(
        f"tournament:{match.tournament_id}", "match_created", response.model_dump()
    )
    await ws_manager.broadcast_to_channel(
        f"match:{match.id}", "match_created", response.model_dump()
    )

    return response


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
    response = _match_to_response(match)

    await ws_manager.broadcast_to_channel(
        f"tournament:{match.tournament_id}", "match_updated", response.model_dump()
    )
    await ws_manager.broadcast_to_channel(
        f"match:{match.id}", "match_updated", response.model_dump()
    )

    return response


@router.patch("/{match_id}/dota/result", response_model=MatchResponse)
async def apply_dota_match_result(
    match_id: str,
    data: DotaMatchResultUpdate,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    if data.home_score == data.away_score:
        raise HTTPException(
            status_code=400,
            detail="Won maps must be different to finish a Dota match",
        )

    radiant_win = data.home_score > data.away_score
    match.radiant_win = radiant_win
    match.duration = data.duration
    match.home_score = data.home_score
    match.away_score = data.away_score
    match.home_kills = data.home_kills
    match.away_kills = data.away_kills
    match.dota_match_id = None
    match.first_blood_time = None
    match.status = "finished"
    match.winner_team_id = match.home_team_id if radiant_win else match.away_team_id

    if data.duration is not None:
        match.timer_seconds = data.duration

    await db.commit()
    await db.refresh(match)
    response = _match_to_response(match)

    await ws_manager.broadcast_to_channel(
        f"match:{match.id}", "match_updated", response.model_dump()
    )

    if match.tournament_id:
        await ws_manager.broadcast_to_channel(
            f"tournament:{match.tournament_id}",
            "match_updated",
            response.model_dump(),
        )

    return response


@router.delete("/{match_id}", status_code=204)
async def delete_match(match_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    await db.delete(match)
    await db.commit()

    await ws_manager.broadcast_to_channel(
        f"tournament:{match.tournament_id}", "match_deleted", {"id": match_id}
    )
    await ws_manager.broadcast_to_channel(
        f"match:{match.id}", "match_deleted", {"id": match_id}
    )
