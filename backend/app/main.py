from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.database import init_db, async_session
from app.models_db import User, Match
from app.routers import (
    auth_router,
    matches_router,
    score_timer_router,
    player_stats_router,
    overlay_router,
    tournament_bracket_router,
)


async def seed_demo_data():
    async with async_session() as session:
        user_result = await session.execute(
            select(User).where(User.username == "admin")
        )

        if not user_result.scalar_one_or_none():
            session.add(User(username="admin", password="admin123", role="admin"))

        demo_matches = [
            Match(
                id="match-1",
                home_team="Innopolis Falcons",
                away_team="KFU Wolves",
                home_score=2,
                away_score=1,
                status="finished",
                timer_seconds=5400,
                sport="football",
                start_time=datetime(2026, 6, 12, 18, 0),
            ),
            Match(
                id="match-2",
                home_team="IT Tigers",
                away_team="Kazan Lions",
                home_score=0,
                away_score=0,
                status="scheduled",
                timer_seconds=0,
                sport="football",
                start_time=datetime(2026, 6, 12, 20, 0),
            ),
            Match(
                id="match-3",
                home_team="Cyber Bears",
                away_team="Red Foxes",
                home_score=1,
                away_score=3,
                status="finished",
                timer_seconds=5400,
                sport="football",
                start_time=datetime(2026, 6, 13, 17, 30),
            ),
            Match(
                id="match-4",
                home_team="Green Wolves",
                away_team="White Sharks",
                home_score=0,
                away_score=0,
                status="scheduled",
                timer_seconds=0,
                sport="football",
                start_time=datetime(2026, 6, 14, 18, 0),
            ),
            Match(
                id="match-5",
                home_team="Winner QF1",
                away_team="Winner QF2",
                home_score=0,
                away_score=0,
                status="scheduled",
                timer_seconds=0,
                sport="football",
                start_time=datetime(2026, 6, 16, 19, 0),
            ),
            Match(
                id="match-6",
                home_team="Winner QF3",
                away_team="Winner QF4",
                home_score=0,
                away_score=0,
                status="scheduled",
                timer_seconds=0,
                sport="football",
                start_time=datetime(2026, 6, 16, 21, 0),
            ),
            Match(
                id="match-7",
                home_team="Winner SF1",
                away_team="Winner SF2",
                home_score=0,
                away_score=0,
                status="scheduled",
                timer_seconds=0,
                sport="football",
                start_time=datetime(2026, 6, 20, 20, 0),
            ),
        ]

        for demo_match in demo_matches:
            existing_match = await session.get(Match, demo_match.id)

            if not existing_match:
                session.add(demo_match)

        await session.commit()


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