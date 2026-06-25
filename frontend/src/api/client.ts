const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const text = await response.text();

  if (!response.ok) {
    throw new Error(text || `Request failed with status ${response.status}`);
  }

  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}

export type LoginResponse = {
  success: boolean;
  username?: string;
  message?: string;
};

export type BackendTournament = {
  id: string;
  title: string;
  sport: string;
  season: string;
  stage: string;
  status: "draft" | "active" | "completed" | string;
  date_range: string;
  teams_count: number;
  matches_count: number;
};

export type MatchStatus = "scheduled" | "live" | "paused" | "finished";

export type BackendTeam = {
  id: string;
  name: string;
  seed: number;
  group_name?: string | null;
};

export type GroupStandingRow = {
  team_id: string;
  team_name: string;
  group_name: string;
  played: number;
  wins: number;
  losses: number;
  score_for: number;
  score_against: number;
  score_diff: number;
  rank: number;
};

export type TournamentCreatePayload = {
  title: string;
  team_names: string[];
  sport: string;
  season: string;
  stage: string;
  status: "draft" | "active" | "completed";
  date_range?: string;
};

export type BackendMatch = {
  id: string;
  home_team: string;
  away_team: string;
  home_score: number;
  away_score: number;
  status: MatchStatus | string;
  timer_seconds: number;
  sport: string;
  stage_type?: "group" | "playoff" | string;
  group_name?: string | null;
  created_at: string;
  start_time?: string | null;
  tournament_id?: string | null;
  bracket_id?: string | null;
  template_slot_key?: string | null;
  round_index?: number | null;
  round_name?: string | null;
  bracket_order?: number | null;
  next_match_id?: string | null;
  next_match_slot?: string | null;
  // Dota 2 fields
  duration?: number | null;
  radiant_win?: boolean | null;
  home_kills?: number;
  away_kills?: number;
  dota_match_id?: string | null;
  first_blood_time?: number | null;
};

export type MatchUpdatePayload = Partial<{
  home_team: string;
  away_team: string;
  status: MatchStatus | string;
  sport: string;
}>;

export type MatchCreatePayload = {
  home_team: string;
  away_team: string;
  tournament_id?: string;
  round_name?: string;
  start_time?: string | null;
  sport?: string;
  match_format?: "BO1" | "BO3";
  stage_type?: "group" | "playoff" | string;
  group_name?: string | null;
};

export type DotaResultPayload = {
  home_score: number;
  away_score: number;
  home_kills: number;
  away_kills: number;
  duration?: number | null;
};

export type BackendPlayerStats = {
  id: string;
  match_id: string;
  player_name: string;
  team: "home" | "away" | "radiant" | "dire" | string;
  role: string;
  hero_id: number | null;
  hero_name: string;
  player_slot: number | null;
  lane_role: number | null;
  kills: number;
  deaths: number;
  assists: number;
  level: number | null;
  gold_per_min: number | null;
  xp_per_min: number | null;
  net_worth: number | null;
  last_hits: number | null;
  denies: number | null;
  hero_damage: number | null;
  tower_damage: number | null;
  hero_healing: number | null;
  goals: number | null;
  yellow_cards: number | null;
  red_cards: number | null;
  shots: number | null;
  shots_on_target: number | null;
};

export type PlayerStatsCreatePayload = {
  match_id?: string;
  player_name: string;
  team: "home" | "away" | "radiant" | "dire" | string;
  role?: string;
  hero_id?: number | null;
  hero_name?: string;
  player_slot?: number | null;
  lane_role?: number | null;
  kills?: number;
  deaths?: number;
  assists?: number;
  level?: number | null;
  gold_per_min?: number | null;
  xp_per_min?: number | null;
  net_worth?: number | null;
  last_hits?: number | null;
  denies?: number | null;
  hero_damage?: number | null;
  tower_damage?: number | null;
  hero_healing?: number | null;
  goals?: number | null;
  yellow_cards?: number | null;
  red_cards?: number | null;
  shots?: number | null;
  shots_on_target?: number | null;
};

export type PlayerStatsUpdatePayload = Partial<
  Pick<
    BackendPlayerStats,
    | "player_name"
    | "team"
    | "role"
    | "hero_id"
    | "hero_name"
    | "player_slot"
    | "lane_role"
    | "kills"
    | "deaths"
    | "assists"
    | "level"
    | "gold_per_min"
    | "xp_per_min"
    | "net_worth"
    | "last_hits"
    | "denies"
    | "hero_damage"
    | "tower_damage"
    | "hero_healing"
    | "goals"
    | "yellow_cards"
    | "red_cards"
    | "shots"
    | "shots_on_target"
  >
>;

export type HudTheme = "red" | "blue" | "gold";
export type HudStatsMode = "full" | "combat" | "economy";
export type HudMode = "full" | "player" | "teams" | "caster" | "pause";

export type OverlayConfig = {
  show_score: boolean;
  show_timer: boolean;
  show_player_stats: boolean;
  selected_player_ids: string[];
  home_camera_url: string;
  away_camera_url: string;
  player_camera_urls: Record<string, string>;
  caster_camera_url: string;
  waiting_stage_label: string;
  waiting_timer_seconds: number | null;
  theme: HudTheme;
  selected_player_id: string;
  selected_stats_mode: HudStatsMode;
  show_webcams: boolean;
  hud_mode: HudMode;
};

export type OverlayConfigPayload = Partial<OverlayConfig>;

export type OverlayData = {
  match: BackendMatch;
  overlay_config: OverlayConfig;
  player_stats: BackendPlayerStats[];
};

export function loginRequest(username: string, password: string) {
  return request<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function logoutRequest() {
  return request<{ success: boolean }>("/api/auth/logout", {
    method: "POST",
  });
}

export function getTournamentsRequest() {
  return request<BackendTournament[]>("/api/tournaments");
}

export function getTournamentRequest(tournamentId: string) {
  return request<BackendTournament>(`/api/tournaments/${tournamentId}`);
}

export function getTournamentTeamsRequest(tournamentId: string) {
  return request<BackendTeam[]>(`/api/tournaments/${tournamentId}/teams`);
}

export function updateTournamentTeamGroupRequest(
  tournamentId: string,
  teamId: string,
  groupName: string | null
) {
  return request<BackendTeam>(
    `/api/tournaments/${tournamentId}/teams/${teamId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ group_name: groupName }),
    }
  );
}

export function autoAssignTournamentGroupsRequest(
  tournamentId: string,
  groupCount = 2
) {
  return request<BackendTeam[]>(
    `/api/tournaments/${tournamentId}/groups/auto`,
    {
      method: "POST",
      body: JSON.stringify({ group_count: groupCount }),
    }
  );
}

export function getTournamentGroupStandingsRequest(tournamentId: string) {
  return request<GroupStandingRow[]>(
    `/api/tournaments/${tournamentId}/groups/standings`
  );
}

export function createPlayoffFromGroupsRequest(
  tournamentId: string,
  payload: { playoff_size?: 2 | 4 | 8; qualifiers_per_group?: number } = {}
) {
  return request<TournamentBracketData>(
    `/api/tournaments/${tournamentId}/playoff/from-groups`,
    {
      method: "POST",
      body: JSON.stringify({
        qualifiers_per_group: payload.qualifiers_per_group ?? 2,
        playoff_size: payload.playoff_size ?? 4,
      }),
    }
  );
}

export function createTournamentRequest(payload: TournamentCreatePayload) {
  return request<BackendTournament>("/api/tournaments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteTournamentRequest(tournamentId: string) {
  return request<void>(`/api/tournaments/${tournamentId}`, {
    method: "DELETE",
  });
}

export function getMatchesRequest() {
  return request<BackendMatch[]>("/api/matches");
}

export function getTournamentMatchesRequest(tournamentId: string) {
  return request<BackendMatch[]>(
    `/api/matches?tournament_id=${encodeURIComponent(tournamentId)}`
  );
}

export function getMatchRequest(matchId: string) {
  return request<BackendMatch>(`/api/matches/${matchId}`);
}

export function createMatchRequest(payload: MatchCreatePayload) {
  return request<BackendMatch>("/api/matches", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteMatchRequest(matchId: string) {
  return request<void>(`/api/matches/${matchId}`, {
    method: "DELETE",
  });
}

export function updateMatchRequest(
  matchId: string,
  payload: MatchUpdatePayload
) {
  return request<BackendMatch>(`/api/matches/${matchId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function applyDotaResultRequest(
  matchId: string,
  payload: DotaResultPayload
) {
  return request<BackendMatch>(`/api/matches/${matchId}/dota/result`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function getGameStateRequest(matchId: string) {
  return request<BackendMatch>(`/api/matches/${matchId}/game`);
}

export function updateScoreRequest(
  matchId: string,
  homeScore: number,
  awayScore: number
) {
  return request<BackendMatch>(`/api/matches/${matchId}/game/score`, {
    method: "PATCH",
    body: JSON.stringify({
      home_score: homeScore,
      away_score: awayScore,
    }),
  });
}

export function updateTimerRequest(
  matchId: string,
  action: "start" | "pause" | "reset" | "set",
  seconds?: number
) {
  return request<BackendMatch>(`/api/matches/${matchId}/game/timer`, {
    method: "PATCH",
    body: JSON.stringify({
      action,
      seconds,
    }),
  });
}

export function getPlayersRequest(matchId: string) {
  return request<BackendPlayerStats[]>(`/api/matches/${matchId}/players`);
}

export function createPlayerStatsRequest(
  matchId: string,
  payload: PlayerStatsCreatePayload
) {
  return request<BackendPlayerStats>(`/api/matches/${matchId}/players`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updatePlayerStatsRequest(
  matchId: string,
  playerId: string,
  payload: PlayerStatsUpdatePayload
) {
  return request<BackendPlayerStats>(
    `/api/matches/${matchId}/players/${playerId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export function deletePlayerStatsRequest(matchId: string, playerId: string) {
  return request<void>(`/api/matches/${matchId}/players/${playerId}`, {
    method: "DELETE",
  });
}

export function getPlayerStatsByIdRequest(playerId: string) {
  return request<BackendPlayerStats>(`/api/players/${playerId}`);
}

export function getOverlayRequest(matchId: string) {
  return request<OverlayData>(`/api/matches/${matchId}/overlay`);
}

export function getOverlayConfigRequest(matchId: string) {
  return request<OverlayConfig>(`/api/matches/${matchId}/overlay/config`);
}

export function updateOverlayConfigRequest(
  matchId: string,
  payload: OverlayConfigPayload
) {
  return request<OverlayConfig>(`/api/matches/${matchId}/overlay/config`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export type BracketTeam = {
  id: string;
  name: string;
  seed: number;
};

export type BracketMatch = {
  id: string;
  template_slot_key?: string | null;
  round_index: number;
  round_name: string;
  bracket_order: number;
  home_team: string;
  away_team: string;
  home_score: number;
  away_score: number;
  status: MatchStatus | string;
  winner_team?: string | null;
  start_time?: string | null;
};

export type BracketRound = {
  round_index: number;
  round_name: string;
  matches: BracketMatch[];
};

export type TournamentBracketData = {
  tournament_id: string;
  tournament_title: string;
  bracket_id: string;
  template_id: string;
  teams: BracketTeam[];
  rounds: BracketRound[];
};

export function getTournamentBracketRequest(tournamentId: string) {
  return request<TournamentBracketData>(
    `/api/tournaments/${tournamentId}/bracket`
  );
}

export function generateDemoBracketRequest(tournamentId: string) {
  return request<TournamentBracketData>(
    `/api/tournaments/${tournamentId}/bracket/demo`,
    {
      method: "POST",
    }
  );
}

export function assignMatchToBracketRequest(
  tournamentId: string,
  matchId: string,
  slotKey: string
) {
  return request<TournamentBracketData>(
    `/api/tournaments/${tournamentId}/bracket/assign`,
    {
      method: "POST",
      body: JSON.stringify({
        match_id: matchId,
        slot_key: slotKey,
      }),
    }
  );
}

// --- Dota 2 GSI (Game State Integration) --- //

export type GsiProvider = {
  name: string;
  appid: number;
  version: number;
  steamid: string;
};

export type GsiMap = {
  game_state?: string;
  clock_time?: number;
  radiant_score?: number;
  dire_score?: number;
  customgamename?: string;
};

export type GsiPlayer = {
  name?: string;
  steamid?: string;
  accountid?: string;
  team?: string;
  team_name?: string;
  hero_name?: string;
  hero_id?: number;
  gold?: number;
  kills?: number;
  deaths?: number;
  assists?: number;
  last_hits?: number;
  denies?: number;
  net_worth?: number;
  gpm?: number;
  xpm?: number;
  player_slot?: number;
  slot?: number;
};

export type GsiHero = {
  name?: string;
  id?: number;
  level?: number;
  alive?: boolean;
  health?: number;
  max_health?: number;
  selected_unit?: boolean;
};

export type GsiSpectatorHeroTeams = {
  team2?: Record<string, GsiHero>;
  team3?: Record<string, GsiHero>;
};

export type GsiSpectatorPlayerTeams = {
  team2?: Record<string, GsiPlayer>;
  team3?: Record<string, GsiPlayer>;
};

export type GsiState = {
  provider?: GsiProvider;
  map?: GsiMap;
  player?: GsiPlayer | GsiSpectatorPlayerTeams;
  hero?: GsiHero | GsiSpectatorHeroTeams;
  allplayers?: Record<string, GsiPlayer>;
};

export type GsiObservedPlayer = {
  nickname?: string | null;
  steamid?: string | null;
  accountid?: string | null;
  team?: string | null;
  player_slot?: number | null;
  hero_id?: number | null;
  hero_name?: string | null;
  kills?: number | null;
  deaths?: number | null;
  assists?: number | null;
  net_worth?: number | null;
  last_hits?: number | null;
};

export type GsiStatus = {
  connected: boolean;
  nickname: string | null;
  observed_player?: GsiObservedPlayer;
  state?: GsiState;
};

export type GsiDebugPlayerSummary = {
  key?: string;
  name?: string;
  team?: string;
  slot?: number | null;
  hero_id?: number | null;
  hero_name?: string | null;
};

export type GsiDebugStateSummary = {
  keys?: string[];
  provider?: Partial<GsiProvider>;
  map?: Partial<GsiMap> & {
    name?: string;
    matchid?: string;
  };
  top_level_player?: Partial<GsiPlayer>;
  top_level_hero?: Partial<GsiHero>;
  allplayers_count?: number;
  allplayers?: GsiDebugPlayerSummary[];
};

export type GsiDebugSnapshot = {
  connected: boolean;
  last_update_ts?: number | null;
  seconds_since_update?: number | null;
  incoming_payload?: GsiDebugStateSummary;
  outgoing_payload?: {
    nickname?: string | null;
    connected?: boolean;
    observed_player?: GsiObservedPlayer;
    state?: GsiDebugStateSummary;
  };
  current_state?: GsiDebugStateSummary;
};

export function getGsiStateRequest() {
  return request<GsiState>("/api/dota/gsi/state");
}

export function getGsiStatusRequest() {
  return request<GsiStatus>("/api/dota/gsi/status");
}

export function getGsiDebugRequest() {
  return request<GsiDebugSnapshot>("/api/dota/gsi/debug");
}
