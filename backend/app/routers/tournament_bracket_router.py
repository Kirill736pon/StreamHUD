from collections import defaultdict
from typing import Dict, List, Optional, Tuple

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import (
    BracketMatchResponse,
    BracketRoundResponse,
    BracketTeamResponse,
    TournamentBracketResponse,
)
from app.models_db import Match


router = APIRouter(prefix="/api/tournaments", tags=["tournament bracket"])


# Static playoff structure for MVP v0.
# The data inside every slot is filled from backend Match records.
BRACKET_LAYOUT: List[Tuple[str, int, str, int, Optional[str], Optional[str]]] = [
    ("match-1", 1, "Quarter-finals", 1, "match-5", "home"),
    ("match-2", 1, "Quarter-finals", 2, "match-5", "away"),
    ("match-3", 1, "Quarter-finals", 3, "match-6", "home"),
    ("match-4", 1, "Quarter-finals", 4, "match-6", "away"),
    ("match-5", 2, "Semi-finals", 1, "match-7", "home"),
    ("match-6", 2, "Semi-finals", 2, "match-7", "away"),
    ("match-7", 3, "Final", 1, None, None),
]


def _get_winner(
    status: str,
    home_team: str,
    away_team: str,
    home_score: int,
    away_score: int,
) -> Optional[str]:
    if status != "finished":
        return None

    if home_score == away_score:
        return None

    if home_score > away_score:
        return home_team

    return away_team


@router.get("/{tournament_id}/bracket", response_model=TournamentBracketResponse)
async def get_tournament_bracket(
    tournament_id: str,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Match))
    db_matches = result.scalars().all()

    matches_by_id: Dict[str, Match] = {
        match.id: match for match in db_matches
    }

    slot_overrides: Dict[str, Dict[str, str]] = defaultdict(dict)
    rounds_map: Dict[int, List[BracketMatchResponse]] = defaultdict(list)

    for (
        match_id,
        round_index,
        round_name,
        bracket_order,
        next_match_id,
        next_match_slot,
    ) in BRACKET_LAYOUT:
        match = matches_by_id.get(match_id)

        if match:
            home_team = match.home_team
            away_team = match.away_team
            home_score = match.home_score
            away_score = match.away_score
            status = match.status
        else:
            home_team = f"Winner {bracket_order * 2 - 1}"
            away_team = f"Winner {bracket_order * 2}"
            home_score = 0
            away_score = 0
            status = "scheduled"

        home_team = slot_overrides[match_id].get("home", home_team)
        away_team = slot_overrides[match_id].get("away", away_team)

        winner_team = _get_winner(
            status=status,
            home_team=home_team,
            away_team=away_team,
            home_score=home_score,
            away_score=away_score,
        )

        if winner_team and next_match_id and next_match_slot:
            slot_overrides[next_match_id][next_match_slot] = winner_team

        rounds_map[round_index].append(
            BracketMatchResponse(
                id=match_id,
                round_index=round_index,
                round_name=round_name,
                bracket_order=bracket_order,
                home_team=home_team,
                away_team=away_team,
                home_score=home_score,
                away_score=away_score,
                status=status,
                winner_team=winner_team,
            )
        )

    team_names = []
    for match in db_matches:
        for team_name in [match.home_team, match.away_team]:
            if not team_name.startswith("Winner") and team_name not in team_names:
                team_names.append(team_name)

    rounds = [
        BracketRoundResponse(
            round_index=round_index,
            round_name=matches[0].round_name,
            matches=matches,
        )
        for round_index, matches in sorted(rounds_map.items())
    ]

    return TournamentBracketResponse(
        tournament_id=tournament_id,
        tournament_title="Кубок Иннополиса 2026",
        teams=[
            BracketTeamResponse(
                id=f"team-{index + 1}",
                name=team_name,
                seed=index + 1,
            )
            for index, team_name in enumerate(team_names)
        ],
        rounds=rounds,
    )