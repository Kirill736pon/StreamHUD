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
            columns.add("role")

        # Migrate old "hero" column to "hero_name" + add Dota 2 fields
        if "hero" in columns and "hero_name" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN hero_name VARCHAR(80) NOT NULL DEFAULT 'Неизвестно'"
                )
            )
            columns.add("hero_name")
            await conn.execute(
                text("UPDATE player_stats SET hero_name = hero")
            )

        # Fresh DB may not have hero_name (no old "hero" column to migrate from)
        if "hero_name" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN hero_name VARCHAR(80) NOT NULL DEFAULT 'Неизвестно'"
                )
            )
            columns.add("hero_name")

        if "hero_id" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN hero_id INTEGER"
                )
            )
            columns.add("hero_id")

        if "player_slot" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN player_slot INTEGER"
                )
            )
            columns.add("player_slot")

        if "lane_role" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN lane_role INTEGER"
                )
            )
            columns.add("lane_role")

        if "kills" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN kills INTEGER NOT NULL DEFAULT 0"
                )
            )
            columns.add("kills")

        if "deaths" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN deaths INTEGER NOT NULL DEFAULT 0"
                )
            )
            columns.add("deaths")

        if "level" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN level INTEGER"
                )
            )
            columns.add("level")

        if "gold_per_min" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN gold_per_min INTEGER"
                )
            )
            columns.add("gold_per_min")

        if "xp_per_min" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN xp_per_min INTEGER"
                )
            )
            columns.add("xp_per_min")

        if "net_worth" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN net_worth INTEGER"
                )
            )
            columns.add("net_worth")

        if "last_hits" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN last_hits INTEGER"
                )
            )
            columns.add("last_hits")

        if "denies" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN denies INTEGER"
                )
            )
            columns.add("denies")

        if "hero_damage" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN hero_damage INTEGER"
                )
            )
            columns.add("hero_damage")

        if "tower_damage" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN tower_damage INTEGER"
                )
            )
            columns.add("tower_damage")

        if "hero_healing" not in columns:
            await conn.execute(
                text(
                    "ALTER TABLE player_stats "
                    "ADD COLUMN hero_healing INTEGER"
                )
            )
            columns.add("hero_healing")

        # Match table Dota 2 fields
        result = await conn.execute(text("PRAGMA table_info(teams)"))
        team_columns = {row[1] for row in result}

        if "group_name" not in team_columns:
            await conn.execute(
                text(
                    "ALTER TABLE teams "
                    "ADD COLUMN group_name VARCHAR(20)"
                )
            )

        result = await conn.execute(text("PRAGMA table_info(matches)"))
        match_columns = {row[1] for row in result}

        # General match fields added after initial schema
        if "tournament_id" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN tournament_id VARCHAR(64)"
                )
            )

        if "bracket_id" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN bracket_id VARCHAR(64)"
                )
            )

        if "template_slot_key" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN template_slot_key VARCHAR(20)"
                )
            )

        if "home_team_id" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN home_team_id VARCHAR(64)"
                )
            )

        if "away_team_id" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN away_team_id VARCHAR(64)"
                )
            )

        if "winner_team_id" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN winner_team_id VARCHAR(64)"
                )
            )

        if "round_index" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN round_index INTEGER"
                )
            )

        if "round_name" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN round_name VARCHAR(80)"
                )
            )

        if "bracket_order" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN bracket_order INTEGER"
                )
            )

        if "next_match_id" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN next_match_id VARCHAR(80)"
                )
            )

        if "next_match_slot" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN next_match_slot VARCHAR(10)"
                )
            )

        if "sport" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN sport VARCHAR(50) NOT NULL DEFAULT 'football'"
                )
            )
            match_columns.add("sport")

        if "stage_type" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN stage_type VARCHAR(20) NOT NULL DEFAULT 'group'"
                )
            )
            match_columns.add("stage_type")

        if "group_name" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN group_name VARCHAR(20)"
                )
            )
            match_columns.add("group_name")

        await conn.execute(
            text("UPDATE matches SET stage_type = 'playoff' WHERE bracket_id IS NOT NULL")
        )

        if "start_time" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN start_time DATETIME"
                )
            )

        if "timer_seconds" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN timer_seconds INTEGER NOT NULL DEFAULT 0"
                )
            )

        if "duration" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN duration INTEGER"
                )
            )

        if "radiant_win" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN radiant_win BOOLEAN"
                )
            )
            match_columns.add("radiant_win")

        if "home_kills" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN home_kills INTEGER NOT NULL DEFAULT 0"
                )
            )
            match_columns.add("home_kills")

        if "away_kills" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN away_kills INTEGER NOT NULL DEFAULT 0"
                )
            )
            match_columns.add("away_kills")

        if "dota_match_id" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN dota_match_id VARCHAR(20)"
                )
            )

        if "first_blood_time" not in match_columns:
            await conn.execute(
                text(
                    "ALTER TABLE matches "
                    "ADD COLUMN first_blood_time INTEGER"
                )
            )
