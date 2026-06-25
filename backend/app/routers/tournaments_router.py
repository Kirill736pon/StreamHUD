import re
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import (
    AutoAssignGroupsRequest,
    GroupStandingResponse,
    PlayoffFromGroupsRequest,
    TeamGroupUpdate,
    TeamResponse,
    TournamentBracketResponse,
    TournamentCreate,
    TournamentResponse,
)
from app.models_db import Match, PlayerStats, Team, Tournament, TournamentBracket
from app.services.bracket_service import (
    SINGLE_ELIMINATION_2_TEMPLATE_ID,
    SINGLE_ELIMINATION_4_TEMPLATE_ID,
    SINGLE_ELIMINATION_8_TEMPLATE_ID,
    build_tournament_bracket_response,
    ensure_empty_bracket_slot_matches,
)
from app.ws_manager import ws_manager


router = APIRouter(prefix="/api/tournaments", tags=["tournaments"])


_ALLOWED_STATUSES = {"draft", "active", "completed"}
_UNASSIGNED_GROUP = "Без группы"


def _team_to_response(team: Team) -> TeamResponse:
    return TeamResponse(
        id=team.id,
        name=team.name,
        seed=team.seed,
        group_name=team.group_name,
    )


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


def _normalize_group_name(group_name: str | None) -> str | None:
    if group_name is None:
        return None

    normalized = group_name.strip().upper()

    if not normalized:
        return None

    normalized = normalized.replace("ГРУППА ", "").replace("GROUP ", "")

    return normalized[:20]


def _get_playoff_template_id(playoff_size: int) -> str:
    if playoff_size == 2:
        return SINGLE_ELIMINATION_2_TEMPLATE_ID

    if playoff_size == 4:
        return SINGLE_ELIMINATION_4_TEMPLATE_ID

    if playoff_size == 8:
        return SINGLE_ELIMINATION_8_TEMPLATE_ID

    raise HTTPException(status_code=400, detail="Unsupported playoff size")


def _get_playoff_slot_pairings(
    selected: list[GroupStandingResponse],
    playoff_size: int,
) -> dict[str, tuple[GroupStandingResponse, GroupStandingResponse]]:
    pairings_by_size = {
        2: {"final": (0, 1)},
        4: {"sf1": (0, 3), "sf2": (2, 1)},
        8: {
            "qf1": (0, 7),
            "qf2": (3, 4),
            "qf3": (2, 5),
            "qf4": (1, 6),
        },
    }

    pairings = pairings_by_size.get(playoff_size)

    if not pairings:
        raise HTTPException(status_code=400, detail="Unsupported playoff size")

    return {
        slot_key: (selected[home_index], selected[away_index])
        for slot_key, (home_index, away_index) in pairings.items()
    }


async def _reset_bracket_for_template(
    tournament: Tournament,
    bracket: TournamentBracket,
    template_id: str,
    db: AsyncSession,
) -> None:
    matches_result = await db.execute(
        select(Match).where(Match.bracket_id == bracket.id)
    )

    for match in matches_result.scalars().all():
        if match.id.startswith(f"{tournament.id}-"):
            await db.delete(match)
            continue

        match.bracket_id = None
        match.template_slot_key = None
        match.round_index = 1
        match.round_name = match.round_name or "Playoff match"
        match.bracket_order = None
        match.next_match_id = None
        match.next_match_slot = None

    bracket.template_id = template_id
    await db.flush()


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
        _team_to_response(team)
        for team in teams_result.scalars().all()
    ]


async def _load_group_standings(
    tournament_id: str,
    db: AsyncSession,
) -> list[GroupStandingResponse]:
    teams_result = await db.execute(
        select(Team)
        .where(Team.tournament_id == tournament_id)
        .order_by(Team.group_name.asc().nulls_last(), Team.seed.asc())
    )
    teams = teams_result.scalars().all()
    teams_by_name = {team.name.strip().lower(): team for team in teams}
    rows_by_team_id: dict[str, dict] = {}

    for team in teams:
        group_name = team.group_name or _UNASSIGNED_GROUP
        rows_by_team_id[team.id] = {
            "team_id": team.id,
            "team_name": team.name,
            "group_name": group_name,
            "played": 0,
            "wins": 0,
            "losses": 0,
            "score_for": 0,
            "score_against": 0,
            "score_diff": 0,
        }

    matches_result = await db.execute(
        select(Match).where(
            Match.tournament_id == tournament_id,
            Match.stage_type == "group",
            Match.status == "finished",
        )
    )

    for match in matches_result.scalars().all():
        home_team = teams_by_name.get(match.home_team.strip().lower())
        away_team = teams_by_name.get(match.away_team.strip().lower())

        if not home_team or not away_team:
            continue

        if home_team.group_name and away_team.group_name and home_team.group_name != away_team.group_name:
            continue

        home_row = rows_by_team_id[home_team.id]
        away_row = rows_by_team_id[away_team.id]
        home_row["played"] += 1
        away_row["played"] += 1
        home_row["score_for"] += match.home_score
        home_row["score_against"] += match.away_score
        away_row["score_for"] += match.away_score
        away_row["score_against"] += match.home_score
        home_row["score_diff"] = home_row["score_for"] - home_row["score_against"]
        away_row["score_diff"] = away_row["score_for"] - away_row["score_against"]

        if match.home_score > match.away_score:
            home_row["wins"] += 1
            away_row["losses"] += 1
        elif match.away_score > match.home_score:
            away_row["wins"] += 1
            home_row["losses"] += 1

    grouped_rows: dict[str, list[dict]] = {}

    for row in rows_by_team_id.values():
        grouped_rows.setdefault(row["group_name"], []).append(row)

    standings: list[GroupStandingResponse] = []

    for group_name in sorted(grouped_rows):
        group_rows = sorted(
            grouped_rows[group_name],
            key=lambda row: (
                -row["wins"],
                -row["score_diff"],
                -row["score_for"],
                row["team_name"].lower(),
            ),
        )

        for index, row in enumerate(group_rows):
            standings.append(GroupStandingResponse(**row, rank=index + 1))

    return standings


@router.patch("/{tournament_id}/teams/{team_id}", response_model=TeamResponse)
async def update_tournament_team_group(
    tournament_id: str,
    team_id: str,
    data: TeamGroupUpdate,
    db: AsyncSession = Depends(get_db),
):
    team = await db.get(Team, team_id)

    if not team or team.tournament_id != tournament_id:
        raise HTTPException(status_code=404, detail="Team not found")

    team.group_name = _normalize_group_name(data.group_name)

    await db.commit()
    await db.refresh(team)

    response = _team_to_response(team)
    await ws_manager.broadcast_to_channel(
        f"tournament:{tournament_id}", "tournament_updated", response.model_dump()
    )

    return response


@router.post("/{tournament_id}/groups/auto", response_model=list[TeamResponse])
async def auto_assign_tournament_groups(
    tournament_id: str,
    data: AutoAssignGroupsRequest,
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
    teams = teams_result.scalars().all()

    if len(teams) < data.group_count:
        raise HTTPException(status_code=400, detail="Not enough teams for group count")

    group_names = [chr(ord("A") + index) for index in range(data.group_count)]

    for index, team in enumerate(teams):
        team.group_name = group_names[index % data.group_count]

    await db.commit()

    updated_result = await db.execute(
        select(Team)
        .where(Team.tournament_id == tournament_id)
        .order_by(Team.group_name.asc(), Team.seed.asc())
    )
    updated_teams = [_team_to_response(team) for team in updated_result.scalars().all()]

    await ws_manager.broadcast_to_channel(
        f"tournament:{tournament_id}",
        "tournament_updated",
        {"type": "groups_auto_assigned"},
    )

    return updated_teams


@router.get("/{tournament_id}/groups/standings", response_model=list[GroupStandingResponse])
async def get_tournament_group_standings(
    tournament_id: str,
    db: AsyncSession = Depends(get_db),
):
    tournament = await db.get(Tournament, tournament_id)

    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    return await _load_group_standings(tournament_id=tournament_id, db=db)


@router.post(
    "/{tournament_id}/playoff/from-groups",
    response_model=TournamentBracketResponse,
)
async def create_playoff_from_groups(
    tournament_id: str,
    data: PlayoffFromGroupsRequest,
    db: AsyncSession = Depends(get_db),
):
    tournament = await db.get(Tournament, tournament_id)

    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    standings = await _load_group_standings(tournament_id=tournament_id, db=db)
    grouped: dict[str, list[GroupStandingResponse]] = {}

    for row in standings:
        if row.group_name == _UNASSIGNED_GROUP:
            continue
        grouped.setdefault(row.group_name, []).append(row)

    group_names = sorted(grouped)

    if len(group_names) < 2:
        raise HTTPException(status_code=400, detail="At least two groups are required")

    qualifiers = [
        grouped[group_name][: data.qualifiers_per_group]
        for group_name in group_names
    ]

    if any(len(group) < data.qualifiers_per_group for group in qualifiers):
        raise HTTPException(
            status_code=400,
            detail="Each selected group needs enough qualified teams",
        )

    selected = [row for group in qualifiers for row in group]

    if len(selected) != data.playoff_size:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Selected groups produce {len(selected)} teams, "
                f"but {data.playoff_size}-team playoff was selected"
            ),
        )

    template_id = _get_playoff_template_id(data.playoff_size)

    bracket_result = await db.execute(
        select(TournamentBracket).where(TournamentBracket.tournament_id == tournament.id)
    )
    bracket = bracket_result.scalar_one_or_none()

    if not bracket:
        bracket = TournamentBracket(
            id=f"{tournament.id}-bracket",
            tournament_id=tournament.id,
            template_id=template_id,
            status="active",
        )
        db.add(bracket)
        await db.flush()
    else:
        await _reset_bracket_for_template(
            tournament=tournament,
            bracket=bracket,
            template_id=template_id,
            db=db,
        )

    await ensure_empty_bracket_slot_matches(tournament=tournament, bracket=bracket, db=db)

    teams_result = await db.execute(
        select(Team).where(Team.tournament_id == tournament.id)
    )
    teams_by_id = {team.id: team for team in teams_result.scalars().all()}

    matches_result = await db.execute(
        select(Match).where(Match.bracket_id == bracket.id)
    )
    matches_by_slot = {
        match.template_slot_key: match
        for match in matches_result.scalars().all()
        if match.template_slot_key
    }

    pairings = _get_playoff_slot_pairings(
        selected=selected,
        playoff_size=data.playoff_size,
    )

    for slot_key, (home_row, away_row) in pairings.items():
        match = matches_by_slot.get(slot_key)

        if not match:
            continue

        home_team = teams_by_id.get(home_row.team_id)
        away_team = teams_by_id.get(away_row.team_id)

        if not home_team or not away_team:
            continue

        match.home_team_id = home_team.id
        match.away_team_id = away_team.id
        match.home_team = home_team.name
        match.away_team = away_team.name
        match.home_score = 0
        match.away_score = 0
        match.status = "scheduled"
        match.winner_team_id = None
        match.stage_type = "playoff"
        match.group_name = None

    await db.commit()

    response = await build_tournament_bracket_response(
        tournament=tournament,
        bracket=bracket,
        db=db,
    )

    await ws_manager.broadcast_to_channel(
        f"tournament:{tournament_id}", "bracket_updated", response.model_dump()
    )

    return response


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
