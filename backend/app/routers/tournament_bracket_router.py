from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import TournamentBracketResponse
from app.services.bracket_service import (
    generate_demo_tournament_bracket_response,
    get_or_create_tournament_bracket_response,
)


router = APIRouter(prefix="/api/tournaments", tags=["tournament bracket"])


@router.get("/{tournament_id}/bracket", response_model=TournamentBracketResponse)
async def get_tournament_bracket(
    tournament_id: str,
    db: AsyncSession = Depends(get_db),
):
    return await get_or_create_tournament_bracket_response(
        tournament_id=tournament_id,
        db=db,
    )


@router.post("/{tournament_id}/bracket/demo", response_model=TournamentBracketResponse)
async def generate_demo_tournament_bracket(
    tournament_id: str,
    db: AsyncSession = Depends(get_db),
):
    return await generate_demo_tournament_bracket_response(
        tournament_id=tournament_id,
        db=db,
    )