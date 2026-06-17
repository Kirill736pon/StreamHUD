import re
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import TeamResponse, TournamentCreate, TournamentResponse
from app.models_db import Match, PlayerStats, Team, Tournament, TournamentBracket


router = APIRouter(prefix="/api/tournaments", tags=["tournaments"])


_ALLOWED_STATUSES = {"draft", "active", "completed"}


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", value.strip().lower()).strip("-")
    return slug or "tournament"


def _normalize_status(status: str) -> str:
    normalized = status.strip().lower()

    if normalized not in _ALLOWED_STATUSES:
        raise HTTPException(
            status_code=400,
            detail="Tournament status must be draft, active, or completed",
        )

    return normalized


def _normalize_team_names(team_names: list[str]) -> list[str]:
    cleaned_names = []
    seen_names = set()

    for raw_name in team_names:
        team_name = raw_name.strip()

        if not team_name:
            continue

        team_key = team_name.lower()

        if team_key in seen_names:
            raise HTTPException(
                status_code=400,
                detail=f"Duplicate team name: {team_name}",
            )

        seen_names.add(team_key)
        cleaned_names.append(team_name)

    if len(cleaned_names) < 2:
        raise HTTPException(
            status_code=400,
            detail="Tournament must have at least two teams",
        )

    if len(cleaned_names) > 8:
        raise HTTPException(
            status_code=400,
            detail="MVP v0 supports up to eight teams per tournament",
        )

    return cleaned_names


def _tournament_to_response(
    tournament: Tournament,
    teams_count: int,
    matches_count: int,
) -> TournamentResponse:
    return TournamentResponse(
        id=tournament.id,
        title=tournament.title,
        sport=tournament.sport,
        season=tournament.season,
        stage=tournament.stage,
        status=tournament.status,
        date_range=tournament.date_range,
        teams_count=teams_count,
        matches_count=matches_count,
    )


@router.get("", response_model=list[TournamentResponse])
async def list_tournaments(db: AsyncSession = Depends(get_db)):
    tournaments_result = await db.execute(
        select(Tournament).order_by(Tournament.title.asc())
    )
    tournaments = tournaments_result.scalars().all()

    responses = []

    for tournament in tournaments:
        teams_count_result = await db.execute(
            select(func.count(Team.id)).where(Team.tournament_id == tournament.id)
        )
        matches_count_result = await db.execute(
            select(func.count(Match.id)).where(Match.tournament_id == tournament.id)
        )

        responses.append(
            _tournament_to_response(
                tournament=tournament,
                teams_count=teams_count_result.scalar_one(),
                matches_count=matches_count_result.scalar_one(),
            )
        )

    return responses


@router.get("/{tournament_id}", response_model=TournamentResponse)
async def get_tournament(tournament_id: str, db: AsyncSession = Depends(get_db)):
    tournament = await db.get(Tournament, tournament_id)

    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    teams_count_result = await db.execute(
        select(func.count(Team.id)).where(Team.tournament_id == tournament.id)
    )
    matches_count_result = await db.execute(
        select(func.count(Match.id)).where(Match.tournament_id == tournament.id)
    )

    return _tournament_to_response(
        tournament=tournament,
        teams_count=teams_count_result.scalar_one(),
        matches_count=matches_count_result.scalar_one(),
    )


@router.get("/{tournament_id}/teams", response_model=list[TeamResponse])
async def list_tournament_teams(
    tournament_id: str,
    db: AsyncSession = Depends(get_db),
):
    tournament = await db.get(Tournament, tournament_id)

    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    teams_result = await db.execute(
        select(Team)
        .where(Team.tournament_id == tournament_id)
        .order_by(Team.seed.asc())
    )

    return [
        TeamResponse(
            id=team.id,
            name=team.name,
            seed=team.seed,
        )
        for team in teams_result.scalars().all()
    ]


@router.post("", response_model=TournamentResponse, status_code=201)
async def create_tournament(data: TournamentCreate, db: AsyncSession = Depends(get_db)):
    title = data.title.strip()

    if not title:
        raise HTTPException(status_code=400, detail="Tournament title is required")

    team_names = _normalize_team_names(data.team_names)
    status = _normalize_status(data.status)

    tournament_id = f"{_slugify(title)}-{uuid.uuid4().hex[:8]}"

    tournament = Tournament(
        id=tournament_id,
        title=title,
        sport=data.sport.strip() or "football",
        season=data.season.strip() or "Season 2025/2026",
        stage=data.stage.strip() or "Draft",
        status=status,
        date_range=data.date_range.strip(),
    )

    db.add(tournament)

    for index, team_name in enumerate(team_names):
        db.add(
            Team(
                id=f"{tournament_id}-team-{index + 1}",
                tournament_id=tournament_id,
                name=team_name,
                seed=index + 1,
            )
        )

    await db.commit()
    await db.refresh(tournament)

    return _tournament_to_response(
        tournament=tournament,
        teams_count=len(team_names),
        matches_count=0,
    )
@router.delete("/{tournament_id}", status_code=204)
async def delete_tournament(tournament_id: str, db: AsyncSession = Depends(get_db)):
    tournament = await db.get(Tournament, tournament_id)

    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    match_ids_result = await db.execute(
        select(Match.id).where(Match.tournament_id == tournament_id)
    )
    match_ids = list(match_ids_result.scalars().all())

    if match_ids:
        await db.execute(
            delete(PlayerStats).where(PlayerStats.match_id.in_(match_ids))
        )

        await db.execute(
            delete(Match).where(Match.id.in_(match_ids))
        )

    await db.execute(
        delete(TournamentBracket).where(TournamentBracket.tournament_id == tournament_id)
    )

    await db.execute(
        delete(Team).where(Team.tournament_id == tournament_id)
    )

    await db.delete(tournament)
    await db.commit()

    return None
