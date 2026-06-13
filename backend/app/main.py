from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.database import async_session, init_db
from app.models_db import Team, Tournament, User
from app.routers import (
    auth_router,
    matches_router,
    overlay_router,
    player_stats_router,
    score_timer_router,
    tournament_bracket_router,
)
from app.services.bracket_service import seed_bracket_templates


async def seed_demo_data():
    async with async_session() as session:
        user_result = await session.execute(
            select(User).where(User.username == "admin")
        )

        if not user_result.scalar_one_or_none():
            session.add(User(username="admin", password="admin123", role="admin"))

        await seed_bracket_templates(session)

        await _seed_tournament(
            session=session,
            tournament=Tournament(
                id="innopolis-cup-2026",
                title="Кубок Иннополиса 2026",
                sport="football",
                season="Сезон 2025/2026",
                stage="Групповой этап",
                status="live",
                date_range="12 июня - 20 июня",
            ),
            team_names=[
                "Innopolis Falcons",
                "KFU Wolves",
                "IT Tigers",
                "Kazan Lions",
                "Cyber Bears",
                "Red Foxes",
                "Green Wolves",
                "White Sharks",
            ],
        )

        await _seed_tournament(
            session=session,
            tournament=Tournament(
                id="kfu-hockey-league",
                title="Студенческая хоккейная лига",
                sport="hockey",
                season="Сезон 2025/2026",
                stage="Полуфинал",
                status="upcoming",
                date_range="3 июля - 15 июля",
            ),
            team_names=[
                "KFU Ice Wolves",
                "Innopolis North",
                "Kazan Storm",
                "Volga Bears",
                "Blue Foxes",
                "Red Tigers",
            ],
        )

        await _seed_tournament(
            session=session,
            tournament=Tournament(
                id="university-basketball",
                title="University Basketball Cup",
                sport="basketball",
                season="Весенний сезон",
                stage="Финал",
                status="finished",
                date_range="1 мая - 30 мая",
            ),
            team_names=[
                "Basket Hawks",
                "Campus Lions",
                "Court Sharks",
                "Orange Bulls",
            ],
        )

        await session.commit()


async def _seed_tournament(session, tournament: Tournament, team_names: list[str]):
    existing_tournament = await session.get(Tournament, tournament.id)

    if not existing_tournament:
        session.add(tournament)

    for index, team_name in enumerate(team_names):
        team_id = f"{tournament.id}-team-{index + 1}"
        existing_team = await session.get(Team, team_id)

        if not existing_team:
            session.add(
                Team(
                    id=team_id,
                    tournament_id=tournament.id,
                    name=team_name,
                    seed=index + 1,
                )
            )


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await seed_demo_data()
    yield


app = FastAPI(
    title="StreamHUD API",
    description="Backend API for StreamHUD - student sports broadcast platform",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(matches_router.router)
app.include_router(score_timer_router.router)
app.include_router(player_stats_router.router)
app.include_router(overlay_router.router)
app.include_router(tournament_bracket_router.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}