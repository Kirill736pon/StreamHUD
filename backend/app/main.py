import os
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.database import async_session, init_db
from app.models_db import User
from app.routers import (
    auth_router,
    dota_router,
    matches_router,
    overlay_router,
    player_stats_router,
    score_timer_router,
    tournament_bracket_router,
    tournaments_router,
    ws_router,
)
from app.services.bracket_service import seed_bracket_templates


logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)


async def seed_demo_data():
    async with async_session() as session:
        user_result = await session.execute(
            select(User).where(User.username == "admin")
        )

        if not user_result.scalar_one_or_none():
            session.add(User(username="admin", password="admin123", role="admin"))

        await seed_bracket_templates(session)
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

_origins_env = os.getenv("ALLOWED_ORIGINS", "")
if _origins_env:
    _allowed_origins = [o.strip() for o in _origins_env.split(",") if o.strip()]
else:
    _allowed_origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://10.93.26.177:5173",
        "http://10.93.26.177",
        "null",
    ]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(tournaments_router.router)
app.include_router(matches_router.router)
app.include_router(score_timer_router.router)
app.include_router(player_stats_router.router)
app.include_router(player_stats_router.profile_router)
app.include_router(overlay_router.router)
app.include_router(tournament_bracket_router.router)
app.include_router(dota_router.router)
app.include_router(ws_router.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
