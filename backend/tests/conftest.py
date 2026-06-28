"""Shared test fixtures for StreamHUD backend tests."""
import asyncio
import sys
from pathlib import Path

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

# Add backend root to path so 'app' imports work
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import Base, get_db
from app.main import app


@pytest.fixture(scope="session")
def event_loop():
    """Create a single event loop for the entire test session."""
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="session")
async def test_engine():
    """Create an async SQLite engine for testing."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest_asyncio.fixture
async def test_session(test_engine):
    """Create a test database session."""
    session_factory = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)
    async with session_factory() as session:
        yield session


@pytest_asyncio.fixture
async def client(test_engine):
    """Create an async test client with database override."""
    session_factory = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def seeded_client(test_engine):
    """Create a test client with seeded demo data (admin user, tournament, match)."""
    session_factory = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    # Seed test data
    async with session_factory() as session:
        from app.models_db import User, Tournament, Team, Match

        # Create admin user
        existing = await session.execute(
            __import__("sqlalchemy").select(User).where(User.username == "admin")
        )
        if not existing.scalar_one_or_none():
            session.add(User(username="admin", password="admin123", role="admin"))

        # Create tournament
        session.add(Tournament(
            id="test-tournament-1",
            title="Test Tournament",
            sport="dota2",
            season="Season 2025/2026",
            stage="Group Stage",
            status="active",
            date_range="2026-06-24 - 2026-06-26"
        ))

        # Create teams
        session.add(Team(id="team-1", tournament_id="test-tournament-1", name="Team Alpha", seed=1))
        session.add(Team(id="team-2", tournament_id="test-tournament-1", name="Team Beta", seed=2))

        # Create match
        session.add(Match(
            id="test-match-1",
            tournament_id="test-tournament-1",
            home_team="Team Alpha",
            away_team="Team Beta",
            home_team_id="team-1",
            away_team_id="team-2",
            home_score=0,
            away_score=0,
            status="scheduled",
            sport="dota2"
        ))

        await session.commit()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    # Cleanup
    async with session_factory() as session:
        from app.models_db import User, Tournament, Team, Match
        await session.execute(__import__("sqlalchemy").delete(Match))
        await session.execute(__import__("sqlalchemy").delete(Team))
        await session.execute(__import__("sqlalchemy").delete(Tournament))
        await session.execute(__import__("sqlalchemy").delete(User))
        await session.commit()

    app.dependency_overrides.clear()
