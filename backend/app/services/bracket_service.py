from collections import defaultdict
from typing import Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    BracketMatchResponse,
    BracketRoundResponse,
    BracketTeamResponse,
    TournamentBracketResponse,
)
from app.models_db import (
    BracketTemplate,
    BracketTemplateSlot,
    Match,
    Team,
    Tournament,
    TournamentBracket,
)


SINGLE_ELIMINATION_4_TEMPLATE_ID = "single-elimination-4"
SINGLE_ELIMINATION_8_TEMPLATE_ID = "single-elimination-8"


SINGLE_ELIMINATION_4_SLOTS = [
    {
        "slot_key": "sf1",
        "round_index": 1,
        "round_name": "Semi-finals",
        "bracket_order": 1,
        "source_home_slot_key": None,
        "source_away_slot_key": None,
        "next_slot_key": "final",
        "next_match_slot": "home",
    },
    {
        "slot_key": "sf2",
        "round_index": 1,
        "round_name": "Semi-finals",
        "bracket_order": 2,
        "source_home_slot_key": None,
        "source_away_slot_key": None,
        "next_slot_key": "final",
        "next_match_slot": "away",
    },
    {
        "slot_key": "final",
        "round_index": 2,
        "round_name": "Final",
        "bracket_order": 1,
        "source_home_slot_key": "sf1",
        "source_away_slot_key": "sf2",
        "next_slot_key": None,
        "next_match_slot": None,
    },
]


SINGLE_ELIMINATION_8_SLOTS = [
    {
        "slot_key": "qf1",
        "round_index": 1,
        "round_name": "Quarter-finals",
        "bracket_order": 1,
        "source_home_slot_key": None,
        "source_away_slot_key": None,
        "next_slot_key": "sf1",
        "next_match_slot": "home",
    },
    {
        "slot_key": "qf2",
        "round_index": 1,
        "round_name": "Quarter-finals",
        "bracket_order": 2,
        "source_home_slot_key": None,
        "source_away_slot_key": None,
        "next_slot_key": "sf1",
        "next_match_slot": "away",
    },
    {
        "slot_key": "qf3",
        "round_index": 1,
        "round_name": "Quarter-finals",
        "bracket_order": 3,
        "source_home_slot_key": None,
        "source_away_slot_key": None,
        "next_slot_key": "sf2",
        "next_match_slot": "home",
    },
    {
        "slot_key": "qf4",
        "round_index": 1,
        "round_name": "Quarter-finals",
        "bracket_order": 4,
        "source_home_slot_key": None,
        "source_away_slot_key": None,
        "next_slot_key": "sf2",
        "next_match_slot": "away",
    },
    {
        "slot_key": "sf1",
        "round_index": 2,
        "round_name": "Semi-finals",
        "bracket_order": 1,
        "source_home_slot_key": "qf1",
        "source_away_slot_key": "qf2",
        "next_slot_key": "final",
        "next_match_slot": "home",
    },
    {
        "slot_key": "sf2",
        "round_index": 2,
        "round_name": "Semi-finals",
        "bracket_order": 2,
        "source_home_slot_key": "qf3",
        "source_away_slot_key": "qf4",
        "next_slot_key": "final",
        "next_match_slot": "away",
    },
    {
        "slot_key": "final",
        "round_index": 3,
        "round_name": "Final",
        "bracket_order": 1,
        "source_home_slot_key": "sf1",
        "source_away_slot_key": "sf2",
        "next_slot_key": None,
        "next_match_slot": None,
    },
]


async def seed_bracket_templates(db: AsyncSession) -> None:
    await _seed_template(
        db=db,
        template_id=SINGLE_ELIMINATION_4_TEMPLATE_ID,
        name="Single elimination 4 teams",
        participant_count=4,
        round_count=2,
        slots=SINGLE_ELIMINATION_4_SLOTS,
    )

    await _seed_template(
        db=db,
        template_id=SINGLE_ELIMINATION_8_TEMPLATE_ID,
        name="Single elimination 8 teams",
        participant_count=8,
        round_count=3,
        slots=SINGLE_ELIMINATION_8_SLOTS,
    )


async def _seed_template(
    db: AsyncSession,
    template_id: str,
    name: str,
    participant_count: int,
    round_count: int,
    slots: list[dict],
) -> None:
    existing_template = await db.get(BracketTemplate, template_id)

    if existing_template:
        return

    db.add(
        BracketTemplate(
            id=template_id,
            name=name,
            bracket_type="single_elimination",
            participant_count=participant_count,
            round_count=round_count,
        )
    )

    for slot in slots:
        db.add(
            BracketTemplateSlot(
                id=f"{template_id}-{slot['slot_key']}",
                template_id=template_id,
                slot_key=slot["slot_key"],
                round_index=slot["round_index"],
                round_name=slot["round_name"],
                bracket_order=slot["bracket_order"],
                source_home_slot_key=slot["source_home_slot_key"],
                source_away_slot_key=slot["source_away_slot_key"],
                next_slot_key=slot["next_slot_key"],
                next_match_slot=slot["next_match_slot"],
            )
        )


async def get_or_create_tournament_bracket_response(
    tournament_id: str,
    db: AsyncSession,
) -> TournamentBracketResponse:
    tournament = await db.get(Tournament, tournament_id)

    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    bracket_result = await db.execute(
        select(TournamentBracket).where(TournamentBracket.tournament_id == tournament_id)
    )
    bracket = bracket_result.scalar_one_or_none()

    if not bracket:
        bracket = await create_tournament_bracket(tournament=tournament, db=db)
        await db.commit()

    return await build_tournament_bracket_response(
        tournament=tournament,
        bracket=bracket,
        db=db,
    )


async def create_tournament_bracket(
    tournament: Tournament,
    db: AsyncSession,
) -> TournamentBracket:
    team_result = await db.execute(
        select(Team)
        .where(Team.tournament_id == tournament.id)
        .order_by(Team.seed.asc())
    )
    teams = team_result.scalars().all()

    if len(teams) < 2:
        raise HTTPException(
            status_code=400,
            detail="Tournament must have at least two teams to create bracket",
        )

    template_id = _select_template_id(team_count=len(teams))
    template = await db.get(BracketTemplate, template_id)

    if not template:
        raise HTTPException(status_code=500, detail="Bracket template not found")

    bracket = TournamentBracket(
        id=f"{tournament.id}-bracket",
        tournament_id=tournament.id,
        template_id=template.id,
        status="active",
    )

    db.add(bracket)
    await db.flush()

    slots_result = await db.execute(
        select(BracketTemplateSlot)
        .where(BracketTemplateSlot.template_id == template.id)
        .order_by(
            BracketTemplateSlot.round_index.asc(),
            BracketTemplateSlot.bracket_order.asc(),
        )
    )
    slots = slots_result.scalars().all()

    match_id_by_slot = {
        slot.slot_key: _build_match_id(
            tournament_id=tournament.id,
            template_id=template.id,
            slot_key=slot.slot_key,
        )
        for slot in slots
    }

    for slot in slots:
        match_id = match_id_by_slot[slot.slot_key]
        next_match_id = (
            match_id_by_slot.get(slot.next_slot_key)
            if slot.next_slot_key
            else None
        )

        home_team_id, home_team_name = _resolve_initial_slot_team(
            slot=slot,
            teams=teams,
            template_id=template.id,
            side="home",
        )
        away_team_id, away_team_name = _resolve_initial_slot_team(
            slot=slot,
            teams=teams,
            template_id=template.id,
            side="away",
        )

        status = "scheduled"
        home_score = 0
        away_score = 0
        winner_team_id = None

        if away_team_name == "BYE" and home_team_id:
            status = "finished"
            home_score = 1
            away_score = 0
            winner_team_id = home_team_id

        if home_team_name == "BYE" and away_team_id:
            status = "finished"
            home_score = 0
            away_score = 1
            winner_team_id = away_team_id

        match = Match(
            id=match_id,
            tournament_id=tournament.id,
            bracket_id=bracket.id,
            template_slot_key=slot.slot_key,
            home_team_id=home_team_id,
            away_team_id=away_team_id,
            winner_team_id=winner_team_id,
            home_team=home_team_name,
            away_team=away_team_name,
            home_score=home_score,
            away_score=away_score,
            status=status,
            timer_seconds=0,
            sport=tournament.sport,
            round_index=slot.round_index,
            round_name=slot.round_name,
            bracket_order=slot.bracket_order,
            next_match_id=next_match_id,
            next_match_slot=slot.next_match_slot,
        )

        db.add(match)

    return bracket


def _select_template_id(team_count: int) -> str:
    if team_count <= 4:
        return SINGLE_ELIMINATION_4_TEMPLATE_ID

    if team_count <= 8:
        return SINGLE_ELIMINATION_8_TEMPLATE_ID

    raise HTTPException(
        status_code=400,
        detail="No bracket template is available for this number of teams",
    )


def _build_match_id(tournament_id: str, template_id: str, slot_key: str) -> str:
    legacy_innopolis_ids = {
        "qf1": "match-1",
        "qf2": "match-2",
        "qf3": "match-3",
        "qf4": "match-4",
        "sf1": "match-5",
        "sf2": "match-6",
        "final": "match-7",
    }

    if tournament_id == "innopolis-cup-2026" and template_id == SINGLE_ELIMINATION_8_TEMPLATE_ID:
        return legacy_innopolis_ids[slot_key]

    return f"{tournament_id}-{slot_key}"


def _resolve_initial_slot_team(
    slot: BracketTemplateSlot,
    teams: List[Team],
    template_id: str,
    side: str,
) -> tuple[Optional[str], str]:
    if slot.round_index != 1:
        source_slot_key = (
            slot.source_home_slot_key if side == "home" else slot.source_away_slot_key
        )

        if source_slot_key:
            return None, f"Winner {source_slot_key.upper()}"

        return None, "TBD"

    seed_number = _get_seed_number_for_slot(
        template_id=template_id,
        slot_key=slot.slot_key,
        side=side,
    )

    if seed_number is None:
        return None, "TBD"

    team = _get_team_by_seed(teams=teams, seed_number=seed_number)

    if team:
        return team.id, team.name

    return None, "BYE"


def _get_seed_number_for_slot(
    template_id: str,
    slot_key: str,
    side: str,
) -> Optional[int]:
    single_elimination_4_seed_map = {
        "sf1": {"home": 1, "away": 4},
        "sf2": {"home": 2, "away": 3},
    }

    single_elimination_8_seed_map = {
        "qf1": {"home": 1, "away": 8},
        "qf2": {"home": 4, "away": 5},
        "qf3": {"home": 3, "away": 6},
        "qf4": {"home": 2, "away": 7},
    }

    if template_id == SINGLE_ELIMINATION_4_TEMPLATE_ID:
        return single_elimination_4_seed_map.get(slot_key, {}).get(side)

    if template_id == SINGLE_ELIMINATION_8_TEMPLATE_ID:
        return single_elimination_8_seed_map.get(slot_key, {}).get(side)

    return None


def _get_team_by_seed(teams: List[Team], seed_number: int) -> Optional[Team]:
    for team in teams:
        if team.seed == seed_number:
            return team

    return None


async def build_tournament_bracket_response(
    tournament: Tournament,
    bracket: TournamentBracket,
    db: AsyncSession,
) -> TournamentBracketResponse:
    teams_result = await db.execute(
        select(Team)
        .where(Team.tournament_id == tournament.id)
        .order_by(Team.seed.asc())
    )
    teams = teams_result.scalars().all()

    matches_result = await db.execute(
        select(Match)
        .where(Match.bracket_id == bracket.id)
        .order_by(Match.round_index.asc(), Match.bracket_order.asc())
    )
    matches = matches_result.scalars().all()

    slot_overrides: Dict[str, Dict[str, str]] = defaultdict(dict)
    resolved_matches: List[BracketMatchResponse] = []

    for match in matches:
        home_label = slot_overrides[match.id].get("home", match.home_team)
        away_label = slot_overrides[match.id].get("away", match.away_team)

        winner_team = _get_match_winner(
            status=match.status,
            home_team=home_label,
            away_team=away_label,
            home_score=match.home_score,
            away_score=match.away_score,
        )

        if winner_team and match.next_match_id and match.next_match_slot:
            slot_overrides[match.next_match_id][match.next_match_slot] = winner_team

        resolved_matches.append(
            BracketMatchResponse(
                id=match.id,
                round_index=match.round_index or 1,
                round_name=match.round_name or "Round",
                bracket_order=match.bracket_order or 1,
                home_team=home_label,
                away_team=away_label,
                home_score=match.home_score,
                away_score=match.away_score,
                status=match.status,
                winner_team=winner_team,
            )
        )

    rounds_map: Dict[int, List[BracketMatchResponse]] = defaultdict(list)

    for match in resolved_matches:
        rounds_map[match.round_index].append(match)

    rounds = [
        BracketRoundResponse(
            round_index=round_index,
            round_name=matches_in_round[0].round_name,
            matches=matches_in_round,
        )
        for round_index, matches_in_round in sorted(rounds_map.items())
    ]

    return TournamentBracketResponse(
        tournament_id=tournament.id,
        tournament_title=tournament.title,
        bracket_id=bracket.id,
        template_id=bracket.template_id,
        teams=[
            BracketTeamResponse(
                id=team.id,
                name=team.name,
                seed=team.seed,
            )
            for team in teams
        ],
        rounds=rounds,
    )


def _get_match_winner(
    status: str,
    home_team: str,
    away_team: str,
    home_score: int,
    away_score: int,
) -> Optional[str]:
    if status != "finished":
        return None

    if home_team == "BYE":
        return away_team

    if away_team == "BYE":
        return home_team

    if home_score == away_score:
        return None

    if home_score > away_score:
        return home_team

    return away_team