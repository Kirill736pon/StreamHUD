from collections import defaultdict
from typing import Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    BracketAssignMatch,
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


SINGLE_ELIMINATION_2_TEMPLATE_ID = "single-elimination-2"
SINGLE_ELIMINATION_4_TEMPLATE_ID = "single-elimination-4"
SINGLE_ELIMINATION_8_TEMPLATE_ID = "single-elimination-8"


SINGLE_ELIMINATION_2_SLOTS = [
    {
        "slot_key": "final",
        "round_index": 1,
        "round_name": "Final",
        "bracket_order": 1,
        "source_home_slot_key": None,
        "source_away_slot_key": None,
        "next_slot_key": None,
        "next_match_slot": None,
    },
]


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
        template_id=SINGLE_ELIMINATION_2_TEMPLATE_ID,
        name="Single elimination 2 teams",
        participant_count=2,
        round_count=1,
        slots=SINGLE_ELIMINATION_2_SLOTS,
    )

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

    bracket = await get_or_create_empty_tournament_bracket(
        tournament=tournament,
        db=db,
    )

    await db.commit()

    return await build_tournament_bracket_response(
        tournament=tournament,
        bracket=bracket,
        db=db,
    )


async def get_or_create_empty_tournament_bracket(
    tournament: Tournament,
    db: AsyncSession,
) -> TournamentBracket:
    bracket_result = await db.execute(
        select(TournamentBracket).where(TournamentBracket.tournament_id == tournament.id)
    )
    bracket = bracket_result.scalar_one_or_none()

    if bracket:
        return bracket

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

    return bracket


async def create_empty_bracket_slot_matches(
    tournament: Tournament,
    bracket: TournamentBracket,
    db: AsyncSession,
) -> None:
    slots_result = await db.execute(
        select(BracketTemplateSlot)
        .where(BracketTemplateSlot.template_id == bracket.template_id)
        .order_by(
            BracketTemplateSlot.round_index.asc(),
            BracketTemplateSlot.bracket_order.asc(),
        )
    )
    slots = slots_result.scalars().all()

    match_id_by_slot = {
        slot.slot_key: _build_match_id(
            tournament_id=tournament.id,
            template_id=bracket.template_id,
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

        home_team_name = _get_empty_slot_label(slot=slot, side="home")
        away_team_name = _get_empty_slot_label(slot=slot, side="away")

        db.add(
            Match(
                id=match_id,
                tournament_id=tournament.id,
                bracket_id=bracket.id,
                template_slot_key=slot.slot_key,
                home_team_id=None,
                away_team_id=None,
                winner_team_id=None,
                home_team=home_team_name,
                away_team=away_team_name,
                home_score=0,
                away_score=0,
                status="scheduled",
                timer_seconds=0,
                sport=tournament.sport,
                stage_type="playoff",
                group_name=None,
                round_index=slot.round_index,
                round_name=slot.round_name,
                bracket_order=slot.bracket_order,
                next_match_id=next_match_id,
                next_match_slot=slot.next_match_slot,
            )
        )


async def assign_existing_match_to_bracket_slot_response(
    tournament_id: str,
    data: BracketAssignMatch,
    db: AsyncSession,
) -> TournamentBracketResponse:
    tournament = await db.get(Tournament, tournament_id)

    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    bracket = await get_or_create_empty_tournament_bracket(
        tournament=tournament,
        db=db,
    )

    slot = await _get_template_slot(
        template_id=bracket.template_id,
        slot_key=data.slot_key,
        db=db,
    )

    match = await db.get(Match, data.match_id)

    if not match or match.tournament_id != tournament.id:
        raise HTTPException(status_code=404, detail="Match not found in tournament")

    occupied_result = await db.execute(
        select(Match).where(
            Match.bracket_id == bracket.id,
            Match.template_slot_key == slot.slot_key,
            Match.id != match.id,
        )
    )

    occupied_match = occupied_result.scalar_one_or_none()

    if occupied_match:
        if not _is_empty_bracket_slot_match(occupied_match):
            raise HTTPException(status_code=409, detail="Bracket slot is already occupied")

        await db.delete(occupied_match)
        await db.flush()

    if match.bracket_id and match.bracket_id != bracket.id:
        raise HTTPException(status_code=409, detail="Match already belongs to another bracket")

    next_slot = await _get_next_template_slot(
        template_id=bracket.template_id,
        next_slot_key=slot.next_slot_key,
        db=db,
    )
    next_match = None

    if next_slot:
        next_match_result = await db.execute(
            select(Match).where(
                Match.bracket_id == bracket.id,
                Match.template_slot_key == next_slot.slot_key,
            )
        )
        next_match = next_match_result.scalar_one_or_none()

    match.bracket_id = bracket.id
    match.template_slot_key = slot.slot_key
    match.stage_type = "playoff"
    match.group_name = None
    match.round_index = slot.round_index
    match.round_name = slot.round_name
    match.bracket_order = slot.bracket_order
    match.next_match_id = next_match.id if next_match else None
    match.next_match_slot = slot.next_match_slot

    await db.commit()
    await db.refresh(match)

    return await build_tournament_bracket_response(
        tournament=tournament,
        bracket=bracket,
        db=db,
    )


async def generate_demo_tournament_bracket_response(
    tournament_id: str,
    db: AsyncSession,
) -> TournamentBracketResponse:
    tournament = await db.get(Tournament, tournament_id)

    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    bracket = await get_or_create_empty_tournament_bracket(
        tournament=tournament,
        db=db,
    )

    await ensure_empty_bracket_slot_matches(
        tournament=tournament,
        bracket=bracket,
        db=db,
    )

    await fill_first_round_with_seeded_teams(
        tournament=tournament,
        bracket=bracket,
        db=db,
    )

    await db.commit()

    return await build_tournament_bracket_response(
        tournament=tournament,
        bracket=bracket,
        db=db,
    )


async def ensure_empty_bracket_slot_matches(
    tournament: Tournament,
    bracket: TournamentBracket,
    db: AsyncSession,
) -> None:
    matches_result = await db.execute(
        select(Match).where(Match.bracket_id == bracket.id)
    )
    existing_slot_keys = {
        match.template_slot_key for match in matches_result.scalars().all()
    }

    if existing_slot_keys:
        return

    await create_empty_bracket_slot_matches(
        tournament=tournament,
        bracket=bracket,
        db=db,
    )


async def fill_first_round_with_seeded_teams(
    tournament: Tournament,
    bracket: TournamentBracket,
    db: AsyncSession,
) -> None:
    team_result = await db.execute(
        select(Team)
        .where(Team.tournament_id == tournament.id)
        .order_by(Team.seed.asc())
    )
    teams = team_result.scalars().all()

    matches_result = await db.execute(
        select(Match)
        .where(Match.bracket_id == bracket.id)
        .order_by(Match.round_index.asc(), Match.bracket_order.asc())
    )
    matches = matches_result.scalars().all()

    for match in matches:
        if (match.round_index or 1) != 1:
            match.home_team = _get_empty_slot_label_by_match(match=match, side="home")
            match.away_team = _get_empty_slot_label_by_match(match=match, side="away")
            match.home_team_id = None
            match.away_team_id = None
            match.home_score = 0
            match.away_score = 0
            match.status = "scheduled"
            continue

        home_team_id, home_team_name = _resolve_initial_slot_team(
            slot_key=match.template_slot_key or "",
            bracket_order=match.bracket_order or 1,
            teams=teams,
            template_id=bracket.template_id,
            side="home",
        )
        away_team_id, away_team_name = _resolve_initial_slot_team(
            slot_key=match.template_slot_key or "",
            bracket_order=match.bracket_order or 1,
            teams=teams,
            template_id=bracket.template_id,
            side="away",
        )

        match.home_team_id = home_team_id
        match.away_team_id = away_team_id
        match.home_team = home_team_name
        match.away_team = away_team_name
        match.home_score = 0
        match.away_score = 0
        match.status = "scheduled"
        match.winner_team_id = None

        if away_team_name == "BYE" and home_team_id:
            match.status = "finished"
            match.home_score = 1
            match.away_score = 0
            match.winner_team_id = home_team_id

        if home_team_name == "BYE" and away_team_id:
            match.status = "finished"
            match.home_score = 0
            match.away_score = 1
            match.winner_team_id = away_team_id


def _select_template_id(team_count: int) -> str:
    if team_count <= 2:
        return SINGLE_ELIMINATION_2_TEMPLATE_ID

    if team_count <= 4:
        return SINGLE_ELIMINATION_4_TEMPLATE_ID

    if team_count <= 8:
        return SINGLE_ELIMINATION_8_TEMPLATE_ID

    raise HTTPException(
        status_code=400,
        detail="No bracket template is available for this number of teams",
    )


def _build_match_id(tournament_id: str, template_id: str, slot_key: str) -> str:
    return f"{tournament_id}-{slot_key}"


def _get_empty_slot_label(slot: BracketTemplateSlot, side: str) -> str:
    if slot.round_index == 1:
        return "TBD"

    source_slot_key = (
        slot.source_home_slot_key if side == "home" else slot.source_away_slot_key
    )

    if source_slot_key:
        return f"Winner {source_slot_key.upper()}"

    return "TBD"


def _get_empty_slot_label_by_match(match: Match, side: str) -> str:
    if (match.round_index or 1) == 1:
        return "TBD"

    if match.template_slot_key == "final":
        return "Winner SF #1" if side == "home" else "Winner SF #2"

    if match.template_slot_key == "sf1":
        return "Winner QF #1" if side == "home" else "Winner QF #2"

    if match.template_slot_key == "sf2":
        return "Winner QF #3" if side == "home" else "Winner QF #4"

    return "TBD"


def _resolve_initial_slot_team(
    slot_key: str,
    bracket_order: int,
    teams: List[Team],
    template_id: str,
    side: str,
) -> tuple[Optional[str], str]:
    seed_number = _get_seed_number_for_slot(
        template_id=template_id,
        slot_key=slot_key,
        bracket_order=bracket_order,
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
    bracket_order: int,
    side: str,
) -> Optional[int]:
    single_elimination_4_seed_map = {
        "sf1": {"home": 1, "away": 4},
        "sf2": {"home": 2, "away": 3},
    }

    single_elimination_2_seed_map = {
        "final": {"home": 1, "away": 2},
    }

    single_elimination_8_seed_map = {
        "qf1": {"home": 1, "away": 8},
        "qf2": {"home": 4, "away": 5},
        "qf3": {"home": 3, "away": 6},
        "qf4": {"home": 2, "away": 7},
    }

    if template_id == SINGLE_ELIMINATION_2_TEMPLATE_ID:
        return single_elimination_2_seed_map.get(slot_key, {}).get(side)

    if template_id == SINGLE_ELIMINATION_4_TEMPLATE_ID:
        return single_elimination_4_seed_map.get(slot_key, {}).get(side)

    if template_id == SINGLE_ELIMINATION_8_TEMPLATE_ID:
        return single_elimination_8_seed_map.get(slot_key, {}).get(side)

    if bracket_order:
        return bracket_order

    return None


def _get_team_by_seed(teams: List[Team], seed_number: int) -> Optional[Team]:
    for team in teams:
        if team.seed == seed_number:
            return team

    return None


async def _get_template_slot(
    template_id: str,
    slot_key: str,
    db: AsyncSession,
) -> BracketTemplateSlot:
    slot_result = await db.execute(
        select(BracketTemplateSlot).where(
            BracketTemplateSlot.template_id == template_id,
            BracketTemplateSlot.slot_key == slot_key,
        )
    )
    slot = slot_result.scalar_one_or_none()

    if not slot:
        raise HTTPException(status_code=404, detail="Bracket slot not found")

    return slot


async def _get_next_template_slot(
    template_id: str,
    next_slot_key: Optional[str],
    db: AsyncSession,
) -> Optional[BracketTemplateSlot]:
    if not next_slot_key:
        return None

    slot_result = await db.execute(
        select(BracketTemplateSlot).where(
            BracketTemplateSlot.template_id == template_id,
            BracketTemplateSlot.slot_key == next_slot_key,
        )
    )
    return slot_result.scalar_one_or_none()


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

    slot_result = await db.execute(
        select(BracketTemplateSlot)
        .where(BracketTemplateSlot.template_id == bracket.template_id)
        .order_by(
            BracketTemplateSlot.round_index.asc(),
            BracketTemplateSlot.bracket_order.asc(),
        )
    )
    slots = slot_result.scalars().all()

    slot_overrides: Dict[str, Dict[str, str]] = defaultdict(dict)
    resolved_matches_by_slot: Dict[str, BracketMatchResponse] = {}
    matches_by_slot = {
        match.template_slot_key: match
        for match in matches
        if match.template_slot_key
    }

    for slot in slots:
        match = matches_by_slot.get(slot.slot_key)
        home_label = slot_overrides[slot.slot_key].get(
            "home",
            match.home_team if match else _get_empty_slot_label(slot=slot, side="home"),
        )
        away_label = slot_overrides[slot.slot_key].get(
            "away",
            match.away_team if match else _get_empty_slot_label(slot=slot, side="away"),
        )
        home_score = match.home_score if match else 0
        away_score = match.away_score if match else 0
        status = match.status if match else "scheduled"

        winner_team = _get_match_winner(
            status=status,
            home_team=home_label,
            away_team=away_label,
            home_score=home_score,
            away_score=away_score,
        )

        if winner_team and slot.next_slot_key and slot.next_match_slot:
            slot_overrides[slot.next_slot_key][slot.next_match_slot] = winner_team

        resolved_matches_by_slot[slot.slot_key] = (
            BracketMatchResponse(
                id=match.id if match else f"{bracket.id}-{slot.slot_key}",
                template_slot_key=slot.slot_key,
                round_index=slot.round_index,
                round_name=slot.round_name,
                bracket_order=slot.bracket_order,
                home_team=home_label,
                away_team=away_label,
                home_score=home_score,
                away_score=away_score,
                status=status,
                winner_team=winner_team,
                start_time=match.start_time if match else None,
            )
        )

    rounds_map: Dict[int, List[BracketMatchResponse]] = defaultdict(list)
    round_names: Dict[int, str] = {}

    for slot in slots:
        round_names[slot.round_index] = slot.round_name
        rounds_map[slot.round_index].append(resolved_matches_by_slot[slot.slot_key])

    rounds = [
        BracketRoundResponse(
            round_index=round_index,
            round_name=round_names.get(round_index, "Round"),
            matches=rounds_map.get(round_index, []),
        )
        for round_index in sorted(round_names.keys())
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

    if _is_placeholder_team(home_team) or home_team == "BYE":
        return away_team if not _is_placeholder_team(away_team) else None

    if _is_placeholder_team(away_team) or away_team == "BYE":
        return home_team if not _is_placeholder_team(home_team) else None

    if home_score == away_score:
        return None

    if home_score > away_score:
        return home_team

    return away_team


def _is_placeholder_team(value: str) -> bool:
    normalized = value.strip().lower()
    return normalized == "tbd" or normalized.startswith("winner ")


def _is_empty_bracket_slot_match(match: Match) -> bool:
    return _is_placeholder_team(match.home_team) or _is_placeholder_team(match.away_team)
