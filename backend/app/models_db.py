from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _new_id() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    password: Mapped[str] = mapped_column(String(100), nullable=False)
    role: Mapped[str] = mapped_column(String(20), default="admin")


class Tournament(Base):
    __tablename__ = "tournaments"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    sport: Mapped[str] = mapped_column(String(50), nullable=False)
    season: Mapped[str] = mapped_column(String(80), nullable=False)
    stage: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="scheduled")
    date_range: Mapped[str] = mapped_column(String(80), default="")

    teams: Mapped[list["Team"]] = relationship(
        back_populates="tournament",
        cascade="all, delete-orphan",
    )

    bracket: Mapped[Optional["TournamentBracket"]] = relationship(
        back_populates="tournament",
        cascade="all, delete-orphan",
        uselist=False,
    )


class Team(Base):
    __tablename__ = "teams"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    tournament_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    seed: Mapped[int] = mapped_column(Integer, default=0)
    group_name: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)

    tournament: Mapped["Tournament"] = relationship(back_populates="teams")


class BracketTemplate(Base):
    __tablename__ = "bracket_templates"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    bracket_type: Mapped[str] = mapped_column(String(40), nullable=False)
    participant_count: Mapped[int] = mapped_column(Integer, nullable=False)
    round_count: Mapped[int] = mapped_column(Integer, nullable=False)

    slots: Mapped[list["BracketTemplateSlot"]] = relationship(
        back_populates="template",
        cascade="all, delete-orphan",
    )

    brackets: Mapped[list["TournamentBracket"]] = relationship(
        back_populates="template"
    )


class BracketTemplateSlot(Base):
    __tablename__ = "bracket_template_slots"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    template_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("bracket_templates.id", ondelete="CASCADE"),
        nullable=False,
    )

    slot_key: Mapped[str] = mapped_column(String(20), nullable=False)
    round_index: Mapped[int] = mapped_column(Integer, nullable=False)
    round_name: Mapped[str] = mapped_column(String(80), nullable=False)
    bracket_order: Mapped[int] = mapped_column(Integer, nullable=False)

    source_home_slot_key: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    source_away_slot_key: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)

    next_slot_key: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    next_match_slot: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)

    template: Mapped["BracketTemplate"] = relationship(back_populates="slots")

    __table_args__ = (
        UniqueConstraint("template_id", "slot_key", name="uq_template_slot_key"),
    )


class TournamentBracket(Base):
    __tablename__ = "tournament_brackets"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    tournament_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    template_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("bracket_templates.id", ondelete="RESTRICT"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(String(20), default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    tournament: Mapped["Tournament"] = relationship(back_populates="bracket")
    template: Mapped["BracketTemplate"] = relationship(back_populates="brackets")

    matches: Mapped[list["Match"]] = relationship(
        back_populates="bracket",
        cascade="all, delete-orphan",
    )


class Match(Base):
    __tablename__ = "matches"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)

    tournament_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("tournaments.id", ondelete="CASCADE"),
        nullable=True,
    )

    bracket_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("tournament_brackets.id", ondelete="CASCADE"),
        nullable=True,
    )

    template_slot_key: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)

    home_team_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("teams.id", ondelete="SET NULL"),
        nullable=True,
    )

    away_team_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("teams.id", ondelete="SET NULL"),
        nullable=True,
    )

    winner_team_id: Mapped[Optional[str]] = mapped_column(
        String(64),
        ForeignKey("teams.id", ondelete="SET NULL"),
        nullable=True,
    )

    home_team: Mapped[str] = mapped_column(String(100), nullable=False)
    away_team: Mapped[str] = mapped_column(String(100), nullable=False)

    home_score: Mapped[int] = mapped_column(Integer, default=0)
    away_score: Mapped[int] = mapped_column(Integer, default=0)

    status: Mapped[str] = mapped_column(String(20), default="scheduled")
    timer_seconds: Mapped[int] = mapped_column(Integer, default=0)
    sport: Mapped[str] = mapped_column(String(50), default="football")
    stage_type: Mapped[str] = mapped_column(String(20), default="group")
    group_name: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)

    round_index: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    round_name: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    bracket_order: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    next_match_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    next_match_slot: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    start_time: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    # Dota 2 specific fields
    duration: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    radiant_win: Mapped[Optional[bool]] = mapped_column(nullable=True, default=None)
    home_kills: Mapped[int] = mapped_column(Integer, default=0)
    away_kills: Mapped[int] = mapped_column(Integer, default=0)
    dota_match_id: Mapped[Optional[str]] = mapped_column(String(20), nullable=True, unique=True)
    first_blood_time: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    bracket: Mapped[Optional["TournamentBracket"]] = relationship(back_populates="matches")

    players: Mapped[list["PlayerStats"]] = relationship(
        back_populates="match",
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        UniqueConstraint("bracket_id", "round_index", "bracket_order", name="uq_bracket_match_position"),
    )


class PlayerStats(Base):
    __tablename__ = "player_stats"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_id)

    match_id: Mapped[str] = mapped_column(
        String(80),
        ForeignKey("matches.id", ondelete="CASCADE"),
        nullable=False,
    )

    player_name: Mapped[str] = mapped_column(String(100), nullable=False)
    team: Mapped[str] = mapped_column(String(10), nullable=False)  # "radiant" or "dire"
    role: Mapped[str] = mapped_column(String(50), default="Неизвестно", nullable=False)
    hero_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    hero_name: Mapped[str] = mapped_column(String(80), default="Неизвестно", nullable=False)
    player_slot: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    lane_role: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Core Dota 2 stats
    kills: Mapped[int] = mapped_column(Integer, default=0)
    deaths: Mapped[int] = mapped_column(Integer, default=0)
    assists: Mapped[int] = mapped_column(Integer, default=0)
    level: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)

    # Economy
    gold_per_min: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    xp_per_min: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    net_worth: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    last_hits: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    denies: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)

    # Damage & Healing
    hero_damage: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    tower_damage: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    hero_healing: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)

    # Football stats (kept for backward compat, nullable for Dota 2 matches)
    goals: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    yellow_cards: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    red_cards: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    shots: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)
    shots_on_target: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=None)

    match: Mapped["Match"] = relationship(back_populates="players")
