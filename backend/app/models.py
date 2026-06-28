from pydantic import BaseModel, Field, field_validator
from datetime import datetime
from typing import Literal, Optional


# --- Auth ---

class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    success: bool
    username: Optional[str] = None
    message: Optional[str] = None


# --- Tournament ---

class TournamentCreate(BaseModel):
    title: str
    team_names: list[str]
    sport: str = "football"
    season: str = "Season 2025/2026"
    stage: str = "Draft"
    status: str = "draft"
    date_range: str = ""


class TournamentResponse(BaseModel):
    id: str
    title: str
    sport: str
    season: str
    stage: str
    status: str
    date_range: str
    teams_count: int
    matches_count: int


class TeamResponse(BaseModel):
    id: str
    name: str
    seed: int
    group_name: Optional[str] = None


class TeamGroupUpdate(BaseModel):
    group_name: Optional[str] = None


class AutoAssignGroupsRequest(BaseModel):
    group_count: int = Field(default=2, ge=1, le=4)


class GroupStandingResponse(BaseModel):
    team_id: str
    team_name: str
    group_name: str
    played: int
    wins: int
    losses: int
    score_for: int
    score_against: int
    score_diff: int
    rank: int


class PlayoffFromGroupsRequest(BaseModel):
    qualifiers_per_group: int = Field(default=2, ge=1, le=2)
    playoff_size: int = Field(default=4)

    @field_validator("playoff_size")
    @classmethod
    def validate_playoff_size(cls, value: int) -> int:
        if value not in {2, 4, 8}:
            raise ValueError("playoff_size must be 2, 4, or 8")

        return value


# --- Match ---

class MatchStatus(str):
    SCHEDULED = "scheduled"
    LIVE = "live"
    PAUSED = "paused"
    FINISHED = "finished"


class MatchCreate(BaseModel):
    home_team: str
    away_team: str
    start_time: Optional[datetime] = None
    sport: str = "football"
    tournament_id: Optional[str] = None
    round_name: Optional[str] = None
    match_format: Optional[str] = None
    stage_type: str = "group"
    group_name: Optional[str] = None


class MatchUpdate(BaseModel):
    home_team: Optional[str] = None
    away_team: Optional[str] = None
    status: Optional[str] = None
    sport: Optional[str] = None
    stage_type: Optional[str] = None
    group_name: Optional[str] = None


class BracketAssignMatch(BaseModel):
    match_id: str
    slot_key: str


class MatchResponse(BaseModel):
    id: str
    home_team: str
    away_team: str
    home_score: int = 0
    away_score: int = 0
    status: str = "scheduled"
    timer_seconds: int = 0
    sport: str
    stage_type: str = "group"
    group_name: Optional[str] = None
    created_at: datetime
    start_time: Optional[datetime] = None

    tournament_id: Optional[str] = None
    bracket_id: Optional[str] = None
    template_slot_key: Optional[str] = None
    round_index: Optional[int] = None
    round_name: Optional[str] = None
    bracket_order: Optional[int] = None
    next_match_id: Optional[str] = None
    next_match_slot: Optional[str] = None

    # Dota 2 fields
    duration: Optional[int] = None
    radiant_win: Optional[bool] = None
    home_kills: int = 0
    away_kills: int = 0
    dota_match_id: Optional[str] = None
    first_blood_time: Optional[int] = None


# --- Score/Timer ---

class ScoreUpdate(BaseModel):
    home_score: Optional[int] = None
    away_score: Optional[int] = None


class TimerUpdate(BaseModel):
    action: str  # "start", "pause", "reset", "set"
    seconds: Optional[int] = None


class DotaMatchResultUpdate(BaseModel):
    home_score: int = Field(default=0, ge=0)
    away_score: int = Field(default=0, ge=0)
    home_kills: int = Field(default=0, ge=0)
    away_kills: int = Field(default=0, ge=0)
    duration: Optional[int] = Field(default=None, ge=0)


# --- Player Stats ---

class PlayerStatsCreate(BaseModel):
    match_id: Optional[str] = None
    player_name: str
    team: Literal["home", "away", "radiant", "dire"]
    role: str = "Неизвестно"
    hero_id: Optional[int] = None
    hero_name: str = "Неизвестно"
    player_slot: Optional[int] = None
    lane_role: Optional[int] = None

    # Core Dota 2 stats
    kills: int = Field(default=0, ge=0)
    deaths: int = Field(default=0, ge=0)
    assists: int = Field(default=0, ge=0)
    level: Optional[int] = Field(default=None, ge=0)

    # Economy
    gold_per_min: Optional[int] = Field(default=None, ge=0)
    xp_per_min: Optional[int] = Field(default=None, ge=0)
    net_worth: Optional[int] = Field(default=None, ge=0)
    last_hits: Optional[int] = Field(default=None, ge=0)
    denies: Optional[int] = Field(default=None, ge=0)

    # Damage & Healing
    hero_damage: Optional[int] = Field(default=None, ge=0)
    tower_damage: Optional[int] = Field(default=None, ge=0)
    hero_healing: Optional[int] = Field(default=None, ge=0)

    # Football stats (kept for backward compat)
    goals: Optional[int] = Field(default=None, ge=0)
    yellow_cards: Optional[int] = Field(default=None, ge=0)
    red_cards: Optional[int] = Field(default=None, ge=0)
    shots: Optional[int] = Field(default=None, ge=0)
    shots_on_target: Optional[int] = Field(default=None, ge=0)

    @field_validator("player_name")
    @classmethod
    def validate_player_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("player_name is required")
        return normalized

    @field_validator("role", "hero_name")
    @classmethod
    def normalize_optional_text(cls, value: str) -> str:
        return value.strip() or "Неизвестно"


class PlayerStatsUpdate(BaseModel):
    player_name: Optional[str] = None
    team: Optional[Literal["home", "away", "radiant", "dire"]] = None
    role: Optional[str] = None
    hero_id: Optional[int] = None
    hero_name: Optional[str] = None
    player_slot: Optional[int] = None
    lane_role: Optional[int] = None

    # Core Dota 2 stats
    kills: Optional[int] = Field(default=None, ge=0)
    deaths: Optional[int] = Field(default=None, ge=0)
    assists: Optional[int] = Field(default=None, ge=0)
    level: Optional[int] = Field(default=None, ge=0)

    # Economy
    gold_per_min: Optional[int] = Field(default=None, ge=0)
    xp_per_min: Optional[int] = Field(default=None, ge=0)
    net_worth: Optional[int] = Field(default=None, ge=0)
    last_hits: Optional[int] = Field(default=None, ge=0)
    denies: Optional[int] = Field(default=None, ge=0)

    # Damage & Healing
    hero_damage: Optional[int] = Field(default=None, ge=0)
    tower_damage: Optional[int] = Field(default=None, ge=0)
    hero_healing: Optional[int] = Field(default=None, ge=0)

    # Football stats (kept for backward compat)
    goals: Optional[int] = Field(default=None, ge=0)
    yellow_cards: Optional[int] = Field(default=None, ge=0)
    red_cards: Optional[int] = Field(default=None, ge=0)
    shots: Optional[int] = Field(default=None, ge=0)
    shots_on_target: Optional[int] = Field(default=None, ge=0)

    @field_validator("player_name")
    @classmethod
    def validate_optional_player_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value

        normalized = value.strip()
        if not normalized:
            raise ValueError("player_name is required")
        return normalized

    @field_validator("role", "hero_name")
    @classmethod
    def normalize_optional_update_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        return value.strip() or "Неизвестно"


class PlayerStatsResponse(BaseModel):
    id: str
    match_id: str
    player_name: str
    team: str
    role: str
    hero_id: Optional[int] = None
    hero_name: str
    player_slot: Optional[int] = None
    lane_role: Optional[int] = None
    kills: int
    deaths: int
    assists: int
    level: Optional[int] = None
    gold_per_min: Optional[int] = None
    xp_per_min: Optional[int] = None
    net_worth: Optional[int] = None
    last_hits: Optional[int] = None
    denies: Optional[int] = None
    hero_damage: Optional[int] = None
    tower_damage: Optional[int] = None
    hero_healing: Optional[int] = None
    goals: Optional[int] = None
    yellow_cards: Optional[int] = None
    red_cards: Optional[int] = None
    shots: Optional[int] = None
    shots_on_target: Optional[int] = None


# --- Overlay ---

class OverlayConfig(BaseModel):
    show_score: bool = True
    show_timer: bool = True
    show_player_stats: bool = True
    selected_player_ids: list[str] = Field(default_factory=list)

    # HUD settings used by OBS overlay.
    # Stored on backend so OBS and browser share one state.
    home_camera_url: str = ""
    away_camera_url: str = ""
    player_camera_urls: dict[str, str] = Field(default_factory=dict)
    caster_camera_url: str = ""
    waiting_stage_label: str = ""
    waiting_timer_seconds: Optional[int] = None
    theme: str = "red"
    selected_player_id: str = "radiant-1"
    selected_stats_mode: str = "full"
    show_webcams: bool = True

    # Broadcast overlay mode:
    # full - main in-game HUD
    # player - compact selected player popup
    # teams - match intro screen
    # caster - studio/caster screen
    # pause - waiting/info screen
    hud_mode: str = "full"


class OverlayData(BaseModel):
    match: MatchResponse
    overlay_config: OverlayConfig
    player_stats: list[PlayerStatsResponse]


# --- Tournament Bracket ---

class BracketTeamResponse(BaseModel):
    id: str
    name: str
    seed: int


class BracketMatchResponse(BaseModel):
    id: str
    template_slot_key: Optional[str] = None
    round_index: int
    round_name: str
    bracket_order: int

    home_team: str
    away_team: str
    home_score: int
    away_score: int

    status: str
    winner_team: Optional[str] = None
    start_time: Optional[datetime] = None


class BracketRoundResponse(BaseModel):
    round_index: int
    round_name: str
    matches: list[BracketMatchResponse]


class TournamentBracketResponse(BaseModel):
    tournament_id: str
    tournament_title: str
    bracket_id: str
    template_id: str
    teams: list[BracketTeamResponse]
    rounds: list[BracketRoundResponse]
