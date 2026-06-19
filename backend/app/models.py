from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional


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


class MatchUpdate(BaseModel):
    home_team: Optional[str] = None
    away_team: Optional[str] = None
    status: Optional[str] = None
    sport: Optional[str] = None


class MatchResponse(BaseModel):
    id: str
    home_team: str
    away_team: str
    home_score: int = 0
    away_score: int = 0
    status: str = "scheduled"
    timer_seconds: int = 0
    sport: str
    created_at: datetime
    start_time: Optional[datetime] = None

    tournament_id: Optional[str] = None
    bracket_id: Optional[str] = None
    round_index: Optional[int] = None
    round_name: Optional[str] = None
    bracket_order: Optional[int] = None
    next_match_id: Optional[str] = None
    next_match_slot: Optional[str] = None


# --- Score/Timer ---

class ScoreUpdate(BaseModel):
    home_score: Optional[int] = None
    away_score: Optional[int] = None


class TimerUpdate(BaseModel):
    action: str  # "start", "pause", "reset", "set"
    seconds: Optional[int] = None


# --- Player Stats ---

class PlayerStatsCreate(BaseModel):
    match_id: str
    player_name: str
    team: str  # "home" or "away"
    goals: int = 0
    assists: int = 0
    yellow_cards: int = 0
    red_cards: int = 0
    shots: int = 0
    shots_on_target: int = 0


class PlayerStatsUpdate(BaseModel):
    goals: Optional[int] = None
    assists: Optional[int] = None
    yellow_cards: Optional[int] = None
    red_cards: Optional[int] = None
    shots: Optional[int] = None
    shots_on_target: Optional[int] = None


class PlayerStatsResponse(BaseModel):
    id: str
    match_id: str
    player_name: str
    team: str
    goals: int
    assists: int
    yellow_cards: int
    red_cards: int
    shots: int
    shots_on_target: int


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
    theme: str = "red"
    selected_player_id: str = "radiant-1"
    selected_stats_mode: str = "full"
    show_webcams: bool = True

    # Broadcast overlay mode:
    # full - regular game HUD
    # player - selected player card
    # teams - teams intro
    # pause - pause/waiting screen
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
