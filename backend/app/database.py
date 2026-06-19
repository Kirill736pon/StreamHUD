from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import text
from pathlib import Path

DB_DIR = Path(__file__).resolve().parent.parent / "data"
DB_DIR.mkdir(exist_ok=True)

DATABASE_URL = f"sqlite+aiosqlite:///{DB_DIR / 'streamhud.db'}"

engine = create_async_engine(DATABASE_URL, echo=False)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncSession:
    async with async_session() as session:
        yield session


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        result = await conn.execute(text("PRAGMA table_info(player_stats)"))
        columns = {row[1] for row in result}

        if "role" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'Неизвестно'"
                )
            )

        if "hero" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN hero VARCHAR(80) NOT NULL DEFAULT 'Неизвестно'"
                )
            )
