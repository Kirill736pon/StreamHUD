from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.database import init_db, async_session
from app.models_db import Base, User, Match, PlayerStats
from app.routers import auth_router, matches_router, score_timer_router, player_stats_router, overlay_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    # Seed default admin user if not exists
    async with async_session() as session:
        result = await session.execute(select(User).where(User.username == "admin"))
        if not result.scalar_one_or_none():
            session.add(User(username="admin", password="admin123", role="admin"))
            await session.commit()
    yield


app = FastAPI(
    title="StreamHUD API",
    description="Backend API for StreamHUD — student sports broadcast platform",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS — разрешаем фронтенду обращаться к API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Подключаем роутеры
app.include_router(auth_router.router)
app.include_router(matches_router.router)
app.include_router(score_timer_router.router)
app.include_router(player_stats_router.router)
app.include_router(overlay_router.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}