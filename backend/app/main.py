from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.database import init_db, async_session
from app.models_db import User, Match, PlayerStats
from app.routers import (
    auth_router,
    matches_router,
    score_timer_router,
    player_stats_router,
    overlay_router,
)


async def seed_demo_data():
    async with async_session() as session:
        result = await session.execute(select(User).where(User.username == "admin"))
        if not result.scalar_one_or_none():
            session.add(User(username="admin", password="admin123", role="admin"))

        match_result = await session.execute(select(Match).where(Match.id == "match-1"))
        if not match_result.scalar_one_or_none():
            session.add_all(
                [
                    Match(
                        id="match-1",
                        home_team="Innopolis Falcons",
                        away_team="KFU Wolves",
                        home_score=0,
                        away_score=0,
                        status="live",
                        timer_seconds=2700,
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
                ]
            )

        player_result = await session.execute(
            select(PlayerStats).where(PlayerStats.id == "player-a1")
        )
        if not player_result.scalar_one_or_none():
            session.add_all(
                [
                    PlayerStats(
                        id="player-a1",
                        match_id="match-1",
                        player_name="Алексей Морозов",
                        team="home",
                        goals=1,
                        assists=2,
                        shots=4,
                        shots_on_target=2,
                    ),
                    PlayerStats(
                        id="player-a2",
                        match_id="match-1",
                        player_name="Илья Соколов",
                        team="home",
                        goals=0,
                        assists=1,
                        shots=2,
                        shots_on_target=1,
                    ),
                    PlayerStats(
                        id="player-b1",
                        match_id="match-1",
                        player_name="Тимур Хасанов",
                        team="away",
                        goals=1,
                        assists=0,
                        shots=3,
                        shots_on_target=1,
                    ),
                ]
            )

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
        "http://10.93.26.177:5173",
        "http://10.93.26.177",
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


@app.get("/api/health")
async def health():
    return {"status": "ok"}