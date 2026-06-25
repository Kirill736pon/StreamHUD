from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import BracketAssignMatch, TournamentBracketResponse
from app.services.bracket_service import (
    assign_existing_match_to_bracket_slot_response,
    generate_demo_tournament_bracket_response,
    get_or_create_tournament_bracket_response,
)
from app.ws_manager import ws_manager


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


@router.post("/{tournament_id}/bracket/assign", response_model=TournamentBracketResponse)
async def assign_match_to_tournament_bracket(
    tournament_id: str,
    data: BracketAssignMatch,
    db: AsyncSession = Depends(get_db),
):
    response = await assign_existing_match_to_bracket_slot_response(
        tournament_id=tournament_id,
        data=data,
        db=db,
    )

    await ws_manager.broadcast_to_channel(
        f"tournament:{tournament_id}", "bracket_updated", response.model_dump()
    )

    return response


@router.post("/{tournament_id}/bracket/demo", response_model=TournamentBracketResponse)
async def generate_demo_tournament_bracket(
    tournament_id: str,
    db: AsyncSession = Depends(get_db),
):
    response = await generate_demo_tournament_bracket_response(
        tournament_id=tournament_id,
        db=db,
    )

    await ws_manager.broadcast_to_channel(
        f"tournament:{tournament_id}", "bracket_updated", response.model_dump()
    )

    return response
