import { Link, useParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type BackendMatch,
  applyDotaResultRequest,
  createPlayerStatsRequest,
  deletePlayerStatsRequest,
  getGameStateRequest,
  getGsiDebugRequest,
  getGsiStateRequest,
  getOverlayConfigRequest,
  getPlayersRequest,
  getGsiStatusRequest,
  type MatchStatus,
  updateOverlayConfigRequest,
  updateMatchRequest,
  updateTimerRequest,
  type BackendPlayerStats,
  type HudMode,
  type HudStatsMode,
  type HudTheme,
  type OverlayConfig,
  type PlayerStatsCreatePayload,
  updatePlayerStatsRequest,
  type GsiStatus,
  type GsiHero,
  type GsiSpectatorHeroTeams,
  type GsiSpectatorPlayerTeams,
  type GsiPlayer,
  type GsiState,
  type GsiObservedPlayer,
  type GsiDebugSnapshot,
} from "../api/client";
import { useWebSocket } from "../context/WebSocketContext";
import "./MatchControl.css";

type PlayerTeam = "home" | "away";

type PlayerStatsDraft = {
  id: string;
  match_id: string;
  player_name: string;
  team: PlayerTeam;
  role: string;
  hero_name: string;
  kills: number;
  assists: number;
  yellow_cards: number;
  deaths: number;
  net_worth: number;
  last_hits: number;
  isNew?: boolean;
};

type DotaResultDraft = {
  duration: string;
  homeKills: string;
  awayKills: string;
};

type HudOverlaySettings = {
  homeCameraUrl: string;
  awayCameraUrl: string;
  playerCameraUrls: Record<string, string>;
  casterCameraUrl: string;
  waitingStageLabel: string;
  waitingTimerSeconds: number | null;
  theme: HudTheme;
  selectedPlayerId: string;
  selectedStatsMode: HudStatsMode;
  showWebcams: boolean;
  hudMode: HudMode;
};

type HudSaveState = "saved" | "unsaved" | "saving" | "failed";

const DEFAULT_HUD_SETTINGS: HudOverlaySettings = {
  homeCameraUrl: "",
  awayCameraUrl: "",
  playerCameraUrls: {},
  casterCameraUrl: "",
  waitingStageLabel: "",
  waitingTimerSeconds: null,
  theme: "red",
  selectedPlayerId: "",
  selectedStatsMode: "full",
  showWebcams: true,
  hudMode: "full",
};

const HUD_SAVE_STATUS_LABELS: Record<HudSaveState, string> = {
  saved: "Saved",
  unsaved: "Unsaved changes",
  saving: "Saving...",
  failed: "Failed to save",
};

const MATCH_STATUS_OPTIONS: { value: MatchStatus; label: string }[] = [
  { value: "scheduled", label: "Запланирован" },
  { value: "live", label: "Идёт" },
  { value: "paused", label: "Пауза" },
  { value: "finished", label: "Завершён" },
];

function normalizeMatchStatus(status: string): MatchStatus {
  if (
    status === "scheduled" ||
    status === "live" ||
    status === "paused" ||
    status === "finished"
  ) {
    return status;
  }

  return "scheduled";
}

function getStatusLabel(status: MatchStatus) {
  if (status === "live") return "Идёт";
  if (status === "paused") return "Пауза";
  if (status === "finished") return "Завершён";
  return "Запланирован";
}

function getTimerStatusLabel(status: MatchStatus) {
  if (status === "live") return "Идёт";
  if (status === "paused") return "На паузе";
  return "Остановлен";
}

function formatTimer(totalSeconds: number) {
  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0"
  )}`;
}

function formatDurationInput(totalSeconds?: number | null) {
  if (totalSeconds === null || totalSeconds === undefined) {
    return "";
  }

  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function parseDurationField(value: string, label: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return { seconds: null, error: "" };
  }

  if (!trimmed.includes(":")) {
    const seconds = Number(trimmed);

    if (!Number.isInteger(seconds) || seconds < 0) {
      return { seconds: null, error: `${label}: укажите секунды или mm:ss.` };
    }

    return { seconds, error: "" };
  }

  const parts = trimmed.split(":");

  if (parts.length !== 2) {
    return { seconds: null, error: `${label}: используйте формат mm:ss.` };
  }

  const minutes = Number(parts[0]);
  const seconds = Number(parts[1]);

  if (
    !Number.isInteger(minutes) ||
    !Number.isInteger(seconds) ||
    minutes < 0 ||
    seconds < 0 ||
    seconds > 59
  ) {
    return { seconds: null, error: `${label}: используйте формат mm:ss.` };
  }

  return { seconds: minutes * 60 + seconds, error: "" };
}

function parseIntegerField(value: string, label: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return { value: 0, error: "" };
  }

  const parsedValue = Number(trimmed);

  if (!Number.isInteger(parsedValue) || parsedValue < 0) {
    return { value: 0, error: `${label}: укажите целое число 0 или больше.` };
  }

  return { value: parsedValue, error: "" };
}

function normalizeGsiHeroName(heroName?: string) {
  if (!heroName) return "Неизвестно";

  return heroName
    .replace(/^npc_dota_hero_/, "")
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function normalizeToken(value?: string | number | null) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function normalizeHeroToken(value?: string | number | null) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^npc_dota_hero_/, "")
    .replace(/_/g, " ");
}

function parseGsiPlayerSlotKey(slotKey: string) {
  const match = slotKey.match(/\d+/);
  return match ? Number(match[0]) : null;
}

function normalizeGsiTeam(value?: string | number | null) {
  const token = normalizeToken(value);

  if (token.includes("radiant") || token === "home" || token === "2") {
    return "radiant";
  }
  if (token.includes("dire") || token === "away" || token === "3") {
    return "dire";
  }

  return token;
}

function isSpectatorHeroStructure(hero?: GsiHero | GsiSpectatorHeroTeams): boolean {
  if (!hero || typeof hero !== "object") return false;
  return "team2" in hero || "team3" in hero;
}

function findSelectedSpectatorPlayer(state?: GsiState | null): GsiPlayer | null {
  if (!state) return null;

  const hero = state.hero;
  if (!isSpectatorHeroStructure(hero)) return null;

  const teams = ["team2", "team3"] as const;
  const playerNode = state.player ?? {};

  for (const team of teams) {
    const teamHeroes = (hero as GsiSpectatorHeroTeams)[team];
    if (!teamHeroes || typeof teamHeroes !== "object") continue;

    for (const [slotKey, slotHero] of Object.entries(teamHeroes)) {
      if (!slotHero || typeof slotHero !== "object") continue;

      if (slotHero.selected_unit === true) {
        const teamPlayers = (playerNode as GsiSpectatorPlayerTeams)[team];
        const slotPlayer =
          teamPlayers && typeof teamPlayers === "object"
            ? (teamPlayers[slotKey] ?? {})
            : {};

        const teamLabel = normalizeGsiTeam(team);
        const slotNumber = parseGsiPlayerSlotKey(slotKey);

        return {
          name: slotPlayer.name ?? undefined,
          steamid: slotPlayer.steamid ?? undefined,
          accountid: slotPlayer.accountid ?? undefined,
          team: teamLabel,
          team_name: teamLabel,
          player_slot: slotNumber ?? undefined,
          slot: slotNumber ?? undefined,
          hero_id: slotHero.id ?? undefined,
          hero_name: slotHero.name ?? undefined,
          kills: slotPlayer.kills ?? undefined,
          deaths: slotPlayer.deaths ?? undefined,
          assists: slotPlayer.assists ?? undefined,
          net_worth: slotPlayer.net_worth ?? slotPlayer.gold ?? undefined,
          last_hits: slotPlayer.last_hits ?? undefined,
        };
      }
    }
  }

  return null;
}

function getObservedGsiPlayer(state?: GsiState | null) {
  // Spectator mode: find the selected_unit player in team-based structure.
  const selected = findSelectedSpectatorPlayer(state);
  if (selected) return selected;

  // Player mode or fallback: flat allplayers structure.
  const players = Object.entries(state?.allplayers ?? {});
  const flatHero = isSpectatorHeroStructure(state?.hero) ? undefined : state?.hero as GsiHero | undefined;
  const currentHeroName = normalizeHeroToken(flatHero?.name);
  const currentHeroId = flatHero?.id;
  const flatPlayer = state?.player as GsiPlayer | undefined;
  const currentSlot = flatPlayer?.player_slot ?? flatPlayer?.slot ?? null;

  if (players.length === 0) {
    return flatPlayer ?? null;
  }

  const byHero = players.find(([, player]) => {
    const playerHeroName = normalizeHeroToken(player.hero_name);
    const heroMatches =
      Boolean(currentHeroName && playerHeroName === currentHeroName) ||
      Boolean(currentHeroId && player.hero_id === currentHeroId);

    return heroMatches;
  });

  if (byHero) return byHero[1];

  const bySlot = players.find(([slotKey, player]) => {
    const slot = player.player_slot ?? player.slot;
    const slotKeyNumber = parseGsiPlayerSlotKey(slotKey);
    return (
      slot === currentSlot ||
      slotKeyNumber === currentSlot ||
      normalizeToken(slotKey) === normalizeToken(currentSlot)
    );
  });

  if (bySlot) return bySlot[1];

  return flatPlayer ?? null;
}

function getGsiNicknameFromState(state?: GsiState | null) {
  return getObservedGsiPlayer(state)?.name || null;
}

function getGsiObservedSlot(state?: GsiState | null) {
  const observedPlayer = getObservedGsiPlayer(state);
  return observedPlayer?.player_slot ?? observedPlayer?.slot ?? null;
}

function formatGsiDebugTime(seconds?: number | null) {
  if (seconds === null || seconds === undefined) {
    return "no updates";
  }

  if (seconds < 1) {
    return "just now";
  }

  return `${seconds}s ago`;
}

const DEMO_HOME_PLAYERS = [
  { player_name: "Apex", role: "Мид", hero_name: "Invoker", kills: 14, assists: 2, deaths: 0, net_worth: 10400, last_hits: 126 },
  { player_name: "Mars", role: "Оффлейн", hero_name: "Mars", kills: 0, assists: 1, deaths: 0, net_worth: 7200, last_hits: 82 },
  { player_name: "Falcon", role: "Поддержка", hero_name: "Crystal Maiden", kills: 1, assists: 12, deaths: 3, net_worth: 5200, last_hits: 22 },
  { player_name: "CoreOne", role: "Керри", hero_name: "Juggernaut", kills: 7, assists: 4, deaths: 2, net_worth: 12800, last_hits: 164 },
  { player_name: "Rubick", role: "Роум", hero_name: "Rubick", kills: 2, assists: 10, deaths: 4, net_worth: 6100, last_hits: 38 },
];

const DEMO_AWAY_PLAYERS = [
  { player_name: "Wolf", role: "Оффлейн", hero_name: "Mars", kills: 3, assists: 9, deaths: 4, net_worth: 9100, last_hits: 88 },
  { player_name: "Hex", role: "Роум", hero_name: "Rubick", kills: 2, assists: 11, deaths: 5, net_worth: 6100, last_hits: 35 },
  { player_name: "Blade", role: "Керри", hero_name: "Phantom Assassin", kills: 6, assists: 3, deaths: 2, net_worth: 11900, last_hits: 151 },
  { player_name: "Nova", role: "Мид", hero_name: "Lina", kills: 5, assists: 8, deaths: 3, net_worth: 10800, last_hits: 132 },
  { player_name: "Shade", role: "Поддержка", hero_name: "Disruptor", kills: 1, assists: 13, deaths: 6, net_worth: 4700, last_hits: 18 },
];

function getHudSettingsStorageKey(matchId: string) {
  return `streamhud-hud-settings-${matchId || "match-1"}`;
}

function overlayConfigToSettings(config: OverlayConfig): HudOverlaySettings {
  return {
    homeCameraUrl: config.home_camera_url,
    awayCameraUrl: config.away_camera_url,
    playerCameraUrls: config.player_camera_urls ?? {},
    casterCameraUrl: config.caster_camera_url ?? "",
    waitingStageLabel: config.waiting_stage_label ?? "",
    waitingTimerSeconds: config.waiting_timer_seconds ?? null,
    theme: config.theme,
    selectedPlayerId: config.selected_player_id,
    selectedStatsMode: config.selected_stats_mode,
    showWebcams: config.show_webcams,
    hudMode: config.hud_mode ?? DEFAULT_HUD_SETTINGS.hudMode,
  };
}

function settingsToOverlayConfig(settings: HudOverlaySettings): OverlayConfig {
  return {
    show_score: true,
    show_timer: true,
    show_player_stats: true,
    selected_player_ids: [],
    home_camera_url: settings.homeCameraUrl,
    away_camera_url: settings.awayCameraUrl,
    player_camera_urls: settings.playerCameraUrls,
    caster_camera_url: settings.casterCameraUrl,
    waiting_stage_label: settings.waitingStageLabel,
    waiting_timer_seconds: settings.waitingTimerSeconds,
    theme: settings.theme,
    selected_player_id: settings.selectedPlayerId,
    selected_stats_mode: settings.selectedStatsMode,
    show_webcams: settings.showWebcams,
    hud_mode: settings.hudMode,
  };
}

function readHudSettings(matchId: string): HudOverlaySettings {
  try {
    const rawSettings = window.localStorage.getItem(
      getHudSettingsStorageKey(matchId)
    );

    if (!rawSettings) {
      return DEFAULT_HUD_SETTINGS;
    }

    return {
      ...DEFAULT_HUD_SETTINGS,
      ...JSON.parse(rawSettings),
    };
  } catch {
    return DEFAULT_HUD_SETTINGS;
  }
}

function saveHudSettings(matchId: string, settings: HudOverlaySettings) {
  window.localStorage.setItem(
    getHudSettingsStorageKey(matchId),
    JSON.stringify(settings)
  );
}

function getDefaultHudSettings(players: PlayerStatsDraft[]): HudOverlaySettings {
  return {
    ...DEFAULT_HUD_SETTINGS,
    selectedPlayerId: players[0]?.id || "",
  };
}

function getRoundLabel(roundName: string) {
  const normalizedRoundName = roundName.toLowerCase();

  if (normalizedRoundName.includes("quarter")) return "Четвертьфинал";
  if (normalizedRoundName.includes("semi")) return "Полуфинал";
  if (normalizedRoundName.includes("final")) return "Финал";

  return roundName;
}

function createPlayerDraft(
  matchId: string,
  team: PlayerTeam,
  player: (typeof DEMO_HOME_PLAYERS)[number]
): PlayerStatsCreatePayload {
  return {
    match_id: matchId,
    team,
    player_name: player.player_name,
    role: player.role,
    hero_name: player.hero_name,
    kills: player.kills,
    assists: player.assists,
    yellow_cards: 0,
    deaths: player.deaths,
    net_worth: player.net_worth,
    last_hits: player.last_hits,
  };
}

function normalizePlayerTeam(team: string): PlayerTeam {
  return team === "away" ? "away" : "home";
}

function playerToDraft(player: BackendPlayerStats): PlayerStatsDraft {
  return {
    id: player.id,
    match_id: player.match_id,
    player_name: player.player_name,
    team: normalizePlayerTeam(player.team),
    role: player.role || "Неизвестно",
    hero_name: player.hero_name || "Неизвестно",
    kills: player.kills ?? 0,
    deaths: player.deaths ?? 0,
    assists: player.assists ?? 0,
    yellow_cards: player.yellow_cards ?? 0,
    net_worth: player.net_worth ?? 0,
    last_hits: player.last_hits ?? 0,
  };
}

function createEmptyPlayer(matchId: string, team: PlayerTeam): PlayerStatsDraft {
  return {
    id: `new-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    match_id: matchId,
    player_name: "",
    team,
    role: "",
    hero_name: "",
    kills: 0,
    assists: 0,
    yellow_cards: 0,
    deaths: 0,
    net_worth: 0,
    last_hits: 0,
    isNew: true,
  };
}

function getTeamLabel(player: { team: string }, homeTeam: string, awayTeam: string) {
  if (player.team === "home") return homeTeam;
  if (player.team === "away") return awayTeam;
  return player.team;
}

function MatchControl() {
  const { matchId } = useParams();
  const apiMatchId = matchId || "match-1";
  const timerSecondsRef = useRef(0);
  const { subscribe, unsubscribe, addListener, removeListener } = useWebSocket();

  const [homeTeam, setHomeTeam] = useState("Команда 1");
  const [awayTeam, setAwayTeam] = useState("Команда 2");
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [matchStatus, setMatchStatus] = useState<MatchStatus>("scheduled");
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [tournamentId, setTournamentId] = useState<string | null>(null);
  const [roundName, setRoundName] = useState("Матч");
  const [backendMessage, setBackendMessage] = useState("");
  const [isSavingMatchState, setIsSavingMatchState] = useState(false);
  const [dotaResultForm, setDotaResultForm] = useState<DotaResultDraft>({
    duration: "",
    homeKills: "0",
    awayKills: "0",
  });
  const [dotaResultState, setDotaResultState] = useState<
    "idle" | "saving" | "saved" | "failed"
  >("idle");
  const [dotaResultError, setDotaResultError] = useState("");

  const [gsiConnected, setGsiConnected] = useState(false);
  const [gsiNickname, setGsiNickname] = useState<string | null>(null);
  const [gsiState, setGsiState] = useState<GsiState | null>(null);
  const [gsiObservedPlayer, setGsiObservedPlayer] =
    useState<GsiObservedPlayer | null>(null);
  const [gsiDebug, setGsiDebug] = useState<GsiDebugSnapshot | null>(null);

  const [homeCameraUrl, setHomeCameraUrl] = useState("");
  const [awayCameraUrl, setAwayCameraUrl] = useState("");
  const [playerCameraUrls, setPlayerCameraUrls] = useState<Record<string, string>>({});
  const [casterCameraUrl, setCasterCameraUrl] = useState("");
  const [waitingStageLabel, setWaitingStageLabel] = useState("");
  const [waitingTimerInput, setWaitingTimerInput] = useState("");
  const [hudTheme, setHudTheme] = useState<HudTheme>("red");
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [selectedStatsMode, setSelectedStatsMode] = useState<HudStatsMode>("full");
  const [showWebcams, setShowWebcams] = useState(true);
  const [hudMode, setHudMode] = useState<HudMode>("full");
  const [hudSaveState, setHudSaveState] = useState<HudSaveState>("saved");
  const [copyMessage, setCopyMessage] = useState("");

  const [players, setPlayers] = useState<PlayerStatsDraft[]>([]);
  const [statsSaveState, setStatsSaveState] = useState<
    "idle" | "saved" | "saving" | "failed"
  >("idle");
  const [statsError, setStatsError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  const selectedPlayerExists = useMemo(() => {
    return players.some((player) => player.id === selectedPlayerId);
  }, [players, selectedPlayerId]);

  const overlayPath = `/overlay/${apiMatchId}`;
  const previewPath = `/overlay-preview/${apiMatchId}`;
  const tournamentBracketOverlayPath = tournamentId
    ? `/overlay/tournaments/${tournamentId}/bracket`
    : "";
  const tournamentScheduleOverlayPath = tournamentId
    ? `/overlay/tournaments/${tournamentId}/schedule`
    : "";
  const tournamentStandingsOverlayPath = tournamentId
    ? `/overlay/tournaments/${tournamentId}/standings`
    : "";

  const buildFullUrl = useCallback((path: string) => {
    return `${window.location.origin}${path}`;
  }, []);

  const obsUrl = buildFullUrl(overlayPath);
  const previewUrl = buildFullUrl(previewPath);
  const gsiDebugUrl = buildFullUrl("/api/dota/gsi/debug");
  const tournamentBracketOverlayUrl = tournamentBracketOverlayPath
    ? buildFullUrl(tournamentBracketOverlayPath)
    : "";
  const tournamentScheduleOverlayUrl = tournamentScheduleOverlayPath
    ? buildFullUrl(tournamentScheduleOverlayPath)
    : "";
  const tournamentStandingsOverlayUrl = tournamentStandingsOverlayPath
    ? buildFullUrl(tournamentStandingsOverlayPath)
    : "";

  const winnerPrediction = useMemo(() => {
    if (scoreA === scoreB) {
      return null;
    }

    return scoreA > scoreB ? homeTeam : awayTeam;
  }, [awayTeam, homeTeam, scoreA, scoreB]);

  const canFinishMatch = Boolean(winnerPrediction);

  const markHudUnsaved = () => {
    setHudSaveState("unsaved");
    setSavedMessage("");
  };

  const copyToClipboard = async (value: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyMessage(message);
    } catch {
      setCopyMessage("Не удалось скопировать ссылку");
    }

    window.setTimeout(() => {
      setCopyMessage("");
    }, 2200);
  };

  const openExternalPath = (path: string) => {
    window.open(path, "_blank", "noopener,noreferrer");
  };

  const applyMatchState = useCallback((backendMatch: BackendMatch) => {
    setHomeTeam(backendMatch.home_team);
    setAwayTeam(backendMatch.away_team);
    setScoreA(backendMatch.home_score);
    setScoreB(backendMatch.away_score);
    setMatchStatus(normalizeMatchStatus(backendMatch.status));
    setTimerSeconds(backendMatch.timer_seconds);
    timerSecondsRef.current = backendMatch.timer_seconds;
    setTournamentId(backendMatch.tournament_id || null);
    setRoundName(getRoundLabel(backendMatch.round_name || "Матч"));
    setDotaResultForm({
      duration: formatDurationInput(backendMatch.duration),
      homeKills: String(backendMatch.home_kills ?? 0),
      awayKills: String(backendMatch.away_kills ?? 0),
    });
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadHudSettings() {
      const localSettings = readHudSettings(apiMatchId);

      setHomeCameraUrl(localSettings.homeCameraUrl);
      setAwayCameraUrl(localSettings.awayCameraUrl);
      setPlayerCameraUrls(localSettings.playerCameraUrls ?? {});
      setCasterCameraUrl(localSettings.casterCameraUrl);
      setWaitingStageLabel(localSettings.waitingStageLabel);
      setWaitingTimerInput(formatDurationInput(localSettings.waitingTimerSeconds));
      setHudTheme(localSettings.theme);
      setSelectedPlayerId(localSettings.selectedPlayerId);
      setSelectedStatsMode(localSettings.selectedStatsMode);
      setShowWebcams(localSettings.showWebcams);
      setHudMode(localSettings.hudMode);

      try {
        const backendConfig = await getOverlayConfigRequest(apiMatchId);
        const backendSettings = overlayConfigToSettings(backendConfig);

        if (isCancelled) {
          return;
        }

        setHomeCameraUrl(backendSettings.homeCameraUrl);
        setAwayCameraUrl(backendSettings.awayCameraUrl);
        setPlayerCameraUrls(backendSettings.playerCameraUrls ?? {});
        setCasterCameraUrl(backendSettings.casterCameraUrl);
        setWaitingStageLabel(backendSettings.waitingStageLabel);
        setWaitingTimerInput(formatDurationInput(backendSettings.waitingTimerSeconds));
        setHudTheme(backendSettings.theme);
        setSelectedPlayerId(backendSettings.selectedPlayerId);
        setSelectedStatsMode(backendSettings.selectedStatsMode);
        setShowWebcams(backendSettings.showWebcams);
        setHudMode(backendSettings.hudMode);
        setHudSaveState("saved");
        saveHudSettings(apiMatchId, backendSettings);
      } catch {
        if (!isCancelled) {
          setBackendMessage(
            "Настройки HUD взяты из браузера. Конфигурация backend пока недоступна."
          );
          setHudSaveState("failed");
        }
      }
    }

    loadHudSettings();

    return () => {
      isCancelled = true;
    };
  }, [apiMatchId]);

  useEffect(() => {
    let isCancelled = false;

    async function loadPlayers() {
      try {
        const loadedPlayers = await getPlayersRequest(apiMatchId);

        if (isCancelled) {
          return;
        }

        setPlayers(loadedPlayers.map(playerToDraft));
        setSelectedPlayerId((currentSelectedPlayerId) =>
          loadedPlayers.some((player) => player.id === currentSelectedPlayerId)
            ? currentSelectedPlayerId
            : loadedPlayers[0]?.id || ""
        );
      } catch {
        if (!isCancelled) {
          setBackendMessage("Не удалось загрузить игроков для HUD.");
        }
      }
    }

    loadPlayers();

    return () => {
      isCancelled = true;
    };
  }, [apiMatchId]);

  useEffect(() => {
    let isCancelled = false;

    async function loadMatchFromBackend() {
      try {
        const backendMatch = await getGameStateRequest(apiMatchId);

        if (isCancelled) {
          return;
        }

        applyMatchState(backendMatch);
        setBackendMessage("");
      } catch {
        if (!isCancelled) {
          setBackendMessage("Сервер недоступен или матч не найден.");
        }
      }
    }

    loadMatchFromBackend();

    return () => {
      isCancelled = true;
    };
  }, [apiMatchId, applyMatchState]);

  // WebSocket: subscribe to match channel for real-time updates from other users
  useEffect(() => {
    const matchChannel = `match:${apiMatchId}`;
    const gsiChannel = "gsi";

    subscribe(matchChannel);
    subscribe(gsiChannel);

    const handleRemoteScoreUpdate = (msg: { data: unknown }) => {
      const updatedMatch = msg.data as BackendMatch;
      applyMatchState(updatedMatch);
      setBackendMessage("Счёт обновлен (real-time)");
    };

    const handleRemoteTimerUpdate = (msg: { data: unknown }) => {
      const updatedMatch = msg.data as BackendMatch;
      applyMatchState(updatedMatch);
    };

    const handleRemoteMatchUpdate = (msg: { data: unknown }) => {
      const updatedMatch = msg.data as BackendMatch;
      applyMatchState(updatedMatch);
    };

    const handleRemotePlayerUpdate = async () => {
      try {
        const loadedPlayers = await getPlayersRequest(apiMatchId);
        setPlayers(loadedPlayers.map(playerToDraft));
      } catch {
        // ignore
      }
    };

    const handleGsiUpdate = (msg: { data: unknown }) => {
      const payload = msg.data as {
        nickname: string | null;
        connected: boolean;
        observed_player?: GsiObservedPlayer;
        state?: GsiState;
      };
      const nextNickname =
        payload.nickname ||
        payload.observed_player?.nickname ||
        getGsiNicknameFromState(payload.state);

      setGsiNickname(nextNickname);
      setGsiConnected(payload.connected);
      setGsiObservedPlayer(payload.observed_player ?? null);

      if (payload.state) {
        setGsiState(payload.state);
      }

      console.info("[StreamHUD GSI][WS] payload sent to site", {
        connected: payload.connected,
        nickname: nextNickname,
        observedPlayer: payload.observed_player,
        topLevelPlayer: payload.state?.player,
        topLevelHero: payload.state?.hero,
        allplayersCount: Object.keys(payload.state?.allplayers ?? {}).length,
      });
    };

    addListener("score_updated", handleRemoteScoreUpdate);
    addListener("timer_updated", handleRemoteTimerUpdate);
    addListener("match_updated", handleRemoteMatchUpdate);
    addListener("player_created", handleRemotePlayerUpdate);
    addListener("player_updated", handleRemotePlayerUpdate);
    addListener("player_deleted", handleRemotePlayerUpdate);
    addListener("dota_gsi_update", handleGsiUpdate);

    return () => {
      unsubscribe(matchChannel);
      unsubscribe(gsiChannel);
      removeListener("score_updated", handleRemoteScoreUpdate);
      removeListener("timer_updated", handleRemoteTimerUpdate);
      removeListener("match_updated", handleRemoteMatchUpdate);
      removeListener("player_created", handleRemotePlayerUpdate);
      removeListener("player_updated", handleRemotePlayerUpdate);
      removeListener("player_deleted", handleRemotePlayerUpdate);
      removeListener("dota_gsi_update", handleGsiUpdate);
    };
  }, [apiMatchId, applyMatchState, subscribe, unsubscribe, addListener, removeListener]);

  useEffect(() => {
    timerSecondsRef.current = timerSeconds;
  }, [timerSeconds]);

  // GSI status polling
  useEffect(() => {
    Promise.all([
      getGsiStatusRequest(),
      getGsiStateRequest(),
      getGsiDebugRequest(),
    ])
      .then(([status, state, debug]: [GsiStatus, GsiState, GsiDebugSnapshot]) => {
        setGsiConnected(status.connected);
        setGsiState(status.state ?? state);
        setGsiObservedPlayer(status.observed_player ?? null);
        setGsiDebug(debug);
        setGsiNickname(
          status.nickname ||
            status.observed_player?.nickname ||
            getGsiNicknameFromState(status.state ?? state)
        );
      })
      .catch(() => {
        setGsiConnected(false);
      });

    const intervalId = window.setInterval(() => {
      Promise.all([
        getGsiStatusRequest(),
        getGsiStateRequest(),
        getGsiDebugRequest(),
      ])
        .then(
          ([status, state, debug]: [GsiStatus, GsiState, GsiDebugSnapshot]) => {
            const nextState = status.state ?? state;
            setGsiConnected(status.connected);
            setGsiState(nextState);
            setGsiObservedPlayer(status.observed_player ?? null);
            setGsiDebug(debug);
            setGsiNickname(
              status.nickname ||
                status.observed_player?.nickname ||
                getGsiNicknameFromState(nextState)
            );
          }
        )
        .catch(() => {
          setGsiConnected(false);
        });
    }, 10000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (matchStatus !== "live") {
      return;
    }

    const intervalId = window.setInterval(() => {
      setTimerSeconds((currentSeconds) => {
        const nextSeconds = currentSeconds + 1;
        timerSecondsRef.current = nextSeconds;
        return nextSeconds;
      });
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [matchStatus]);

  useEffect(() => {
    if (matchStatus !== "live") {
      return;
    }

    const intervalId = window.setInterval(() => {
      updateTimerRequest(apiMatchId, "set", timerSecondsRef.current).catch(
        () => undefined
      );
    }, 5000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [apiMatchId, matchStatus]);

  const headerSummary = `${homeTeam} vs ${awayTeam} · ${getStatusLabel(
    matchStatus
  )} · Победитель: ${winnerPrediction || "—"}`;

  const updateDotaResultField = <K extends keyof DotaResultDraft>(
    field: K,
    value: DotaResultDraft[K]
  ) => {
    setDotaResultState("idle");
    setDotaResultError("");
    setDotaResultForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const updateMapScore = (team: "home" | "away", value: string) => {
    const parsedValue = Number(value);
    const safeValue = Number.isFinite(parsedValue)
      ? Math.max(0, Math.floor(parsedValue))
      : 0;

    setDotaResultState("idle");
    setDotaResultError("");

    if (team === "home") {
      setScoreA(safeValue);
    } else {
      setScoreB(safeValue);
    }
  };

  const updateBackendStatus = async (nextStatus: MatchStatus) => {
    setIsSavingMatchState(true);
    setMatchStatus(nextStatus);

    try {
      if (matchStatus === "live") {
        await updateTimerRequest(apiMatchId, "set", timerSecondsRef.current);
      }

      const updatedMatch = await updateMatchRequest(apiMatchId, {
        status: nextStatus,
      });

      applyMatchState({
        ...updatedMatch,
        timer_seconds:
          matchStatus === "live"
            ? timerSecondsRef.current
            : updatedMatch.timer_seconds,
      });
      setBackendMessage(`Статус матча сохранён: ${getStatusLabel(nextStatus)}`);
    } catch {
      setBackendMessage(
        "Статус изменён на странице, но не сохранился на сервере"
      );
    } finally {
      setIsSavingMatchState(false);
    }
  };

  const handleTimerAction = async (action: "start" | "pause" | "reset") => {
    setIsSavingMatchState(true);

    if (action === "start") {
      setMatchStatus("live");
    }

    if (action === "pause") {
      setMatchStatus("paused");
    }

    if (action === "reset") {
      setTimerSeconds(0);
      timerSecondsRef.current = 0;
    }

    try {
      if (action === "pause") {
        await updateTimerRequest(apiMatchId, "set", timerSecondsRef.current);
      }

      const updatedMatch = await updateTimerRequest(apiMatchId, action);
      const localTimerSeconds =
        action === "pause" ? timerSecondsRef.current : updatedMatch.timer_seconds;

      applyMatchState({
        ...updatedMatch,
        timer_seconds: localTimerSeconds,
      });

      if (action === "start") {
        setBackendMessage("Таймер запущен");
      } else if (action === "pause") {
        setBackendMessage("Таймер поставлен на паузу");
      } else {
        setBackendMessage("Таймер сброшен");
      }
    } catch {
      setBackendMessage(
        "Таймер изменён на странице, но не сохранился на сервере"
      );
    } finally {
      setIsSavingMatchState(false);
    }
  };

  const handleFinishMatch = async () => {
    if (!winnerPrediction) {
      setBackendMessage(
        "Чтобы закончить матч, нужен разный счёт для автоматического победителя"
      );
      return;
    }

    setIsSavingMatchState(true);
    setMatchStatus("finished");

    try {
      if (matchStatus === "live") {
        await updateTimerRequest(apiMatchId, "set", timerSecondsRef.current);
      }

      const updatedMatch = await updateMatchRequest(apiMatchId, {
        status: "finished",
      });

      applyMatchState({
        ...updatedMatch,
        timer_seconds:
          matchStatus === "live"
            ? timerSecondsRef.current
            : updatedMatch.timer_seconds,
      });
      setBackendMessage(`Матч завершён. Победитель: ${winnerPrediction}`);
    } catch {
      setBackendMessage(
        "Матч завершён на странице, но не сохранился на сервере"
      );
    } finally {
      setIsSavingMatchState(false);
    }
  };

  const handleApplyDotaResult = async () => {
    const parsedDuration = parseDurationField(
      dotaResultForm.duration,
      "Длительность"
    );
    const parsedHomeKills = parseIntegerField(
      dotaResultForm.homeKills,
      `Убийства ${homeTeam}`
    );
    const parsedAwayKills = parseIntegerField(
      dotaResultForm.awayKills,
      `Убийства ${awayTeam}`
    );
    const validationError =
      parsedDuration.error || parsedHomeKills.error || parsedAwayKills.error;

    if (validationError) {
      setDotaResultState("failed");
      setDotaResultError(validationError);
      return;
    }

    if (scoreA === scoreB) {
      setDotaResultState("failed");
      setDotaResultError(
        "Чтобы применить результат, количество выигранных карт должно отличаться."
      );
      return;
    }

    const winnerName = scoreA > scoreB ? homeTeam : awayTeam;

    setDotaResultState("saving");
    setDotaResultError("");
    setIsSavingMatchState(true);

    try {
      const updatedMatch = await applyDotaResultRequest(apiMatchId, {
        home_score: scoreA,
        away_score: scoreB,
        home_kills: parsedHomeKills.value,
        away_kills: parsedAwayKills.value,
        duration: parsedDuration.seconds,
      });

      applyMatchState(updatedMatch);
      setDotaResultState("saved");
      setBackendMessage(`Dota result сохранён. Победитель: ${winnerName}`);
    } catch (error) {
      setDotaResultState("failed");
      setDotaResultError(
        error instanceof Error
          ? `Не удалось сохранить Dota result: ${error.message}`
          : "Не удалось сохранить Dota result."
      );
    } finally {
      setIsSavingMatchState(false);
    }
  };

  const handleStatusChange = (nextStatus: MatchStatus) => {
    if (nextStatus === matchStatus) {
      return;
    }

    if (nextStatus === "live") {
      handleTimerAction("start");
      return;
    }

    if (nextStatus === "paused") {
      handleTimerAction("pause");
      return;
    }

    if (nextStatus === "finished") {
      handleFinishMatch();
      return;
    }

    updateBackendStatus(nextStatus);
  };

  const handleSave = async () => {
    const parsedWaitingTimer = parseDurationField(
      waitingTimerInput,
      "Таймер waiting screen"
    );

    if (parsedWaitingTimer.error) {
      setHudSaveState("failed");
      setSavedMessage(parsedWaitingTimer.error);
      return;
    }

    const safeSelectedPlayerId = selectedPlayerExists
      ? selectedPlayerId
      : players[0]?.id || selectedPlayerId;

    const nextSettings: HudOverlaySettings = {
      homeCameraUrl,
      awayCameraUrl,
      playerCameraUrls,
      casterCameraUrl,
      waitingStageLabel,
      waitingTimerSeconds: parsedWaitingTimer.seconds,
      theme: hudTheme,
      selectedPlayerId: safeSelectedPlayerId,
      selectedStatsMode,
      showWebcams,
      hudMode,
    };

    setSelectedPlayerId(safeSelectedPlayerId);
    saveHudSettings(apiMatchId, nextSettings);
    setHudSaveState("saving");

    try {
      await updateOverlayConfigRequest(
        apiMatchId,
        settingsToOverlayConfig(nextSettings)
      );

      setHudSaveState("saved");
      setSavedMessage(
        "Настройки HUD сохранены на backend. OBS overlay обновится автоматически."
      );
    } catch {
      setHudSaveState("failed");
      setSavedMessage(
        "Настройки сохранены только в браузере. OBS не обновится, пока конфигурация backend недоступна."
      );
    }

    window.setTimeout(() => {
      setSavedMessage("");
    }, 3000);
  };

  const handleResetHudSettings = () => {
    const nextSettings = getDefaultHudSettings(players);

    setHomeCameraUrl(nextSettings.homeCameraUrl);
    setAwayCameraUrl(nextSettings.awayCameraUrl);
    setPlayerCameraUrls(nextSettings.playerCameraUrls);
    setCasterCameraUrl(nextSettings.casterCameraUrl);
    setWaitingStageLabel(nextSettings.waitingStageLabel);
    setWaitingTimerInput(formatDurationInput(nextSettings.waitingTimerSeconds));
    setHudTheme(nextSettings.theme);
    setSelectedPlayerId(nextSettings.selectedPlayerId);
    setSelectedStatsMode(nextSettings.selectedStatsMode);
    setShowWebcams(nextSettings.showWebcams);
    setHudMode(nextSettings.hudMode);
    setHudSaveState("unsaved");
    setSavedMessage("");
  };

  const updatePlayerField = <K extends keyof PlayerStatsDraft>(
    playerId: string,
    field: K,
    value: PlayerStatsDraft[K]
  ) => {
    setStatsSaveState("idle");
    setStatsError("");
    setPlayers((currentPlayers) =>
      currentPlayers.map((player) =>
        player.id === playerId ? { ...player, [field]: value } : player
      )
    );
  };

  const updatePlayerNumberField = (
    playerId: string,
    field:
      | "kills"
      | "deaths"
      | "assists"
      | "net_worth"
      | "last_hits",
    value: string
  ) => {
    const parsedValue = Number(value);
    const safeValue = Number.isFinite(parsedValue)
      ? Math.max(0, parsedValue)
      : 0;

    updatePlayerField(playerId, field, safeValue);
  };

  const updatePlayerCameraUrl = (playerId: string, cameraUrl: string) => {
    setPlayerCameraUrls((currentUrls) => ({
      ...currentUrls,
      [playerId]: cameraUrl,
    }));
    markHudUnsaved();
  };

  const handleAddPlayer = (team: PlayerTeam = "home") => {
    setPlayers((currentPlayers) => [
      ...currentPlayers,
      createEmptyPlayer(apiMatchId, team),
    ]);
    setStatsSaveState("idle");
    setStatsError("");
  };

  const handleCreateDemoPlayers = async () => {
    setStatsSaveState("saving");
    setStatsError("");

    try {
      const createdPlayers = await Promise.all([
        ...DEMO_HOME_PLAYERS.map((player) =>
          createPlayerStatsRequest(
            apiMatchId,
            createPlayerDraft(apiMatchId, "home", player)
          )
        ),
        ...DEMO_AWAY_PLAYERS.map((player) =>
          createPlayerStatsRequest(
            apiMatchId,
            createPlayerDraft(apiMatchId, "away", player)
          )
        ),
      ]);

      setPlayers((currentPlayers) => [
        ...currentPlayers.filter((player) => !player.isNew),
        ...createdPlayers.map(playerToDraft),
      ]);
      setSelectedPlayerId((currentSelectedPlayerId) =>
        currentSelectedPlayerId || createdPlayers[0]?.id || ""
      );
      setStatsSaveState("saved");
    } catch {
      setStatsSaveState("failed");
      setStatsError("Не удалось создать демо-игроков.");
    }
  };

  const handleDeletePlayer = async (playerId: string) => {
    const playerToDelete = players.find((player) => player.id === playerId);

    if (!playerToDelete) {
      return;
    }

    setStatsError("");

    if (playerToDelete.isNew) {
      setPlayers((currentPlayers) =>
        currentPlayers.filter((player) => player.id !== playerId)
      );
      return;
    }

    setStatsSaveState("saving");

    try {
      await deletePlayerStatsRequest(apiMatchId, playerId);
      setPlayers((currentPlayers) =>
        currentPlayers.filter((player) => player.id !== playerId)
      );
      setSelectedPlayerId((currentSelectedPlayerId) =>
        currentSelectedPlayerId === playerId ? "" : currentSelectedPlayerId
      );
      setStatsSaveState("saved");
    } catch {
      setStatsSaveState("failed");
      setStatsError("Не удалось удалить игрока.");
    }
  };

  const validatePlayerDrafts = () => {
    for (const player of players) {
      if (!player.player_name.trim()) {
        return "Укажите имя игрока.";
      }

      if (player.team !== "home" && player.team !== "away") {
        return "Команда должна быть Домашняя/Radiant или Гостевая/Dire.";
      }

      const statValues = [
        player.kills,
        player.deaths,
        player.assists,
        player.net_worth,
        player.last_hits,
      ];

      if (statValues.some((value) => value < 0)) {
        return "Статистика не может быть отрицательной.";
      }
    }

    return "";
  };

  const buildPlayerPayload = (
    player: PlayerStatsDraft
  ): PlayerStatsCreatePayload => ({
    player_name: player.player_name.trim(),
    team: player.team,
    role: player.role.trim() || "Неизвестно",
    hero_name: player.hero_name.trim() || "Неизвестно",
    kills: Math.max(0, player.kills),
    assists: Math.max(0, player.assists),
    yellow_cards: 0,
    deaths: Math.max(0, player.deaths),
    net_worth: Math.max(0, player.net_worth),
    last_hits: Math.max(0, player.last_hits),
  });

  const handleSaveStatistics = async () => {
    const validationError = validatePlayerDrafts();

    if (validationError) {
      setStatsSaveState("failed");
      setStatsError(validationError);
      return;
    }

    setStatsSaveState("saving");
    setStatsError("");

    try {
      const savedPlayers = await Promise.all(
        players.map((player) => {
          const payload = buildPlayerPayload(player);

          if (player.isNew) {
            return createPlayerStatsRequest(apiMatchId, {
              ...payload,
              match_id: apiMatchId,
            });
          }

          return updatePlayerStatsRequest(apiMatchId, player.id, payload);
        })
      );

      setPlayers(savedPlayers.map(playerToDraft));
      setSelectedPlayerId((currentSelectedPlayerId) =>
        savedPlayers.some((player) => player.id === currentSelectedPlayerId)
          ? currentSelectedPlayerId
          : savedPlayers[0]?.id || ""
      );
      setStatsSaveState("saved");
    } catch (error) {
      setStatsSaveState("failed");
      setStatsError(
        error instanceof Error
          ? `Не удалось сохранить статистику: ${error.message}`
          : "Не удалось сохранить статистику."
      );
    }
  };

  const renderPlayerCard = (player: PlayerStatsDraft) => (
    <article className="stats-player-card" key={player.id}>
      <div className="stats-player-main">
        <label>
          <span>Имя игрока</span>
          <input
            value={player.player_name}
            onChange={(event) =>
              updatePlayerField(player.id, "player_name", event.target.value)
            }
            placeholder="Никнейм"
          />
        </label>

        <label>
          <span>Команда</span>
          <select
            value={player.team}
            onChange={(event) =>
              updatePlayerField(
                player.id,
                "team",
                event.target.value as PlayerTeam
              )
            }
          >
            <option value="home">Домашняя / Radiant</option>
            <option value="away">Гостевая / Dire</option>
          </select>
        </label>

        <label>
          <span>Роль</span>
          <input
            value={player.role}
            onChange={(event) =>
              updatePlayerField(player.id, "role", event.target.value)
            }
            placeholder="Неизвестно"
          />
        </label>

        <label>
          <span>Герой</span>
          <input
            value={player.hero_name}
            onChange={(event) =>
              updatePlayerField(player.id, "hero_name", event.target.value)
            }
            placeholder="Неизвестно"
          />
        </label>
      </div>

      <div className="stats-number-grid">
        <label>
          <span>Убийства</span>
          <input
            type="number"
            min="0"
            value={player.kills}
            onChange={(event) =>
              updatePlayerNumberField(player.id, "kills", event.target.value)
            }
          />
        </label>

        <label>
          <span>Смерти</span>
          <input
            type="number"
            min="0"
            value={player.deaths}
            onChange={(event) =>
              updatePlayerNumberField(player.id, "deaths", event.target.value)
            }
          />
        </label>

        <label>
          <span>Помощь</span>
          <input
            type="number"
            min="0"
            value={player.assists}
            onChange={(event) =>
              updatePlayerNumberField(player.id, "assists", event.target.value)
            }
          />
        </label>

        <label>
          <span>Ценность</span>
          <input
            type="number"
            min="0"
            value={player.net_worth}
            onChange={(event) =>
              updatePlayerNumberField(player.id, "net_worth", event.target.value)
            }
          />
        </label>

        <label>
          <span>Ластхиты</span>
          <input
            type="number"
            min="0"
            value={player.last_hits}
            onChange={(event) =>
              updatePlayerNumberField(
                player.id,
                "last_hits",
                event.target.value
              )
            }
          />
        </label>
      </div>

      <div className="stats-card-footer">
        <Link
          to={`/matches/${apiMatchId}/players/${player.id}`}
          className="player-profile-link"
        >
          Смотреть профиль
        </Link>

        <button
          type="button"
          className="stats-delete-button"
          onClick={() => handleDeletePlayer(player.id)}
          disabled={statsSaveState === "saving"}
        >
          Удалить
        </button>
      </div>
    </article>
  );

  const homePlayers = players.filter((player) => player.team === "home");
  const awayPlayers = players.filter((player) => player.team === "away");
  const statsStatusLabel =
    statsSaveState === "saving"
      ? "Сохранение..."
      : statsSaveState === "failed"
        ? "Ошибка сохранения"
        : "Сохранено";
  const dotaResultStatusLabel =
    dotaResultState === "saving"
      ? "Сохранение..."
      : dotaResultState === "failed"
        ? "Ошибка"
        : dotaResultState === "saved"
          ? "Сохранено"
          : "Готов";
  const dotaWinnerLabel = winnerPrediction || "Не определён";
  const observedHeroName = normalizeGsiHeroName(
    gsiObservedPlayer?.hero_name || (gsiState?.hero as GsiHero | undefined)?.name
  );
  const observedTeamName =
    gsiObservedPlayer?.team || (gsiState?.player as GsiPlayer | undefined)?.team || "team unknown";
  const observedSlot =
    gsiObservedPlayer?.player_slot ?? getGsiObservedSlot(gsiState);
  const gsiDebugOutgoing = gsiDebug?.outgoing_payload;
  const gsiDebugState = gsiDebug?.current_state ?? gsiDebugOutgoing?.state;
  const gsiDebugObserved =
    gsiDebugOutgoing?.observed_player ?? gsiObservedPlayer ?? undefined;
  const gsiDebugTopPlayer = gsiDebugState?.top_level_player;
  const gsiDebugTopHero = gsiDebugState?.top_level_hero;
  const gsiDebugPlayers = gsiDebugState?.allplayers ?? [];
  const gsiDebugLastUpdate = formatGsiDebugTime(gsiDebug?.seconds_since_update);

  return (
    <main className="match-control-page">
      <header className="match-control-header">
        <div className="match-control-title">
          <h1>Управление матчем</h1>
          <p>{roundName}</p>
          <span>{headerSummary}</span>
        </div>

        <div className="match-control-header-actions">
          <Link
            to={`/overlay-preview/${apiMatchId}`}
            className="header-action header-action-primary"
          >
            Preview HUD
          </Link>

          <a
            href={`/overlay/${apiMatchId}`}
            className="header-action header-action-secondary"
            target="_blank"
            rel="noreferrer"
          >
            OBS Overlay
          </a>

          <Link
            to={tournamentId ? `/tournaments/${tournamentId}/matches` : "/"}
            className="match-control-back"
          >
            ← Назад к матчам
          </Link>
        </div>
      </header>

      {backendMessage && (
        <p
          className={
            backendMessage.includes("не")
              ? "backend-message error"
              : "backend-message"
          }
        >
          {backendMessage}
        </p>
      )}

      <section className="score-board dota-score-board">
        <div className="score-team score-team-a dota-score-team">
          <h2>{homeTeam}</h2>

          <div className="dota-team-metrics">
            <label>
              <span>Выиграно карт</span>
              <input
                type="number"
                min="0"
                value={scoreA}
                onChange={(event) =>
                  updateMapScore("home", event.target.value)
                }
              />
            </label>

            <label>
              <span>Убийства</span>
              <input
                type="number"
                min="0"
                value={dotaResultForm.homeKills}
                onChange={(event) =>
                  updateDotaResultField("homeKills", event.target.value)
                }
              />
            </label>
          </div>
        </div>

        <div className="dota-match-summary">
          <span className="dota-match-summary-label">Время матча</span>
          <input
            className="dota-duration-input"
            value={dotaResultForm.duration}
            onChange={(event) =>
              updateDotaResultField("duration", event.target.value)
            }
            placeholder="38:42"
          />

          <div className="main-score" aria-label={`Карты ${scoreA} : ${scoreB}`}>
            <span className="main-score-home">{scoreA}</span>
            <span className="main-score-divider">:</span>
            <span className="main-score-away">{scoreB}</span>
          </div>

          <small>Победитель: {dotaWinnerLabel}</small>

          <span
            className={`dota-result-status dota-result-status-${dotaResultState}`}
          >
            {dotaResultStatusLabel}
          </span>

          {dotaResultError && (
            <p className="dota-result-error">{dotaResultError}</p>
          )}

          <button
            type="button"
            className="dota-result-save"
            onClick={handleApplyDotaResult}
            disabled={dotaResultState === "saving" || isSavingMatchState}
          >
            Применить результат
          </button>
        </div>

        <div className="score-team score-team-b dota-score-team">
          <h2>{awayTeam}</h2>

          <div className="dota-team-metrics">
            <label>
              <span>Выиграно карт</span>
              <input
                type="number"
                min="0"
                value={scoreB}
                onChange={(event) =>
                  updateMapScore("away", event.target.value)
                }
              />
            </label>

            <label>
              <span>Убийства</span>
              <input
                type="number"
                min="0"
                value={dotaResultForm.awayKills}
                onChange={(event) =>
                  updateDotaResultField("awayKills", event.target.value)
                }
              />
            </label>
          </div>
        </div>
      </section>

      <section className="match-state-panel">
        <div className="match-state-card status-card">
          <div className="match-state-heading">
            <span>Статус матча</span>
            <strong className={`status-pill status-pill-${matchStatus}`}>
              {getStatusLabel(matchStatus)}
            </strong>
          </div>

          <label className="match-status-select">
            <span>Изменить статус</span>
            <select
              value={matchStatus}
              onChange={(event) =>
                handleStatusChange(event.target.value as MatchStatus)
              }
              disabled={isSavingMatchState}
            >
              {MATCH_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="match-state-card timer-card">
          <div className="match-state-heading">
            <span>Таймер</span>
            <strong>{formatTimer(timerSeconds)}</strong>
          </div>

          <span className={`timer-status timer-status-${matchStatus}`}>
            {getTimerStatusLabel(matchStatus)}
          </span>

          <div className="timer-actions" aria-label="Управление таймером">
            <button
              type="button"
              onClick={() => handleTimerAction("start")}
              disabled={
                isSavingMatchState ||
                matchStatus === "live" ||
                matchStatus === "finished"
              }
            >
              Старт
            </button>

            <button
              type="button"
              onClick={() => handleTimerAction("pause")}
              disabled={isSavingMatchState || matchStatus !== "live"}
            >
              Пауза
            </button>

            <button
              type="button"
              onClick={() => handleTimerAction("reset")}
              disabled={isSavingMatchState}
            >
              Сброс
            </button>
          </div>
        </div>

        <div className="match-state-card winner-card">
          <div className="match-state-heading">
            <span>Победитель</span>
            <strong>{winnerPrediction || "Не определён"}</strong>
          </div>

          <p className={winnerPrediction ? "winner-note" : "winner-note warning"}>
            {winnerPrediction
              ? `Автоматически по счёту: ${winnerPrediction}`
              : "При равном счёте победитель не выбирается автоматически."}
          </p>

          <button
            type="button"
            className="finish-match-button"
            onClick={handleFinishMatch}
            disabled={isSavingMatchState || !canFinishMatch}
          >
            Завершить матч
          </button>
        </div>
      </section>

      <section className="player-stats-panel">
        <div className="player-stats-header">
          <div>
            <h3>Игроки и статистика</h3>
            <p>
              Ручная статистика матча для HUD. Совместимые поля отображаются
              как KDA, ценность и ластхиты.
            </p>
          </div>

          <div className="player-stats-actions">
            <span
              className={`stats-save-status stats-save-status-${statsSaveState}`}
            >
              {statsStatusLabel}
            </span>

            <button
              type="button"
              className="stats-secondary-button"
              onClick={() => handleAddPlayer("home")}
            >
              Добавить игрока
            </button>

            {players.length === 0 && (
              <button
                type="button"
                className="stats-secondary-button"
                onClick={handleCreateDemoPlayers}
                disabled={statsSaveState === "saving"}
              >
                Создать демо-игроков
              </button>
            )}

            <button
              type="button"
              className="stats-save-button"
              onClick={handleSaveStatistics}
              disabled={statsSaveState === "saving"}
            >
              Сохранить статистику
            </button>
          </div>
        </div>

        {statsError && <p className="stats-error-message">{statsError}</p>}

        {players.length === 0 ? (
          <div className="player-stats-empty">
            Игроков пока нет. Добавьте игроков, чтобы показать статистику в HUD.
          </div>
        ) : (
          <div className="player-stats-teams">
            <div className="player-stats-team player-stats-team-home">
              <div className="player-stats-team-title">
                <div>
                  <span>Домашняя / Radiant</span>
                  <strong>{homeTeam}</strong>
                </div>

                <button type="button" onClick={() => handleAddPlayer("home")}>
                  Добавить
                </button>
              </div>

              <div className="player-stats-cards">
                {homePlayers.length > 0 ? (
                  homePlayers.map(renderPlayerCard)
                ) : (
                  <p className="player-stats-team-empty">
                    Игроков Radiant пока нет.
                  </p>
                )}
              </div>
            </div>

            <div className="player-stats-team player-stats-team-away">
              <div className="player-stats-team-title">
                <div>
                  <span>Гостевая / Dire</span>
                  <strong>{awayTeam}</strong>
                </div>

                <button type="button" onClick={() => handleAddPlayer("away")}>
                  Добавить
                </button>
              </div>

              <div className="player-stats-cards">
                {awayPlayers.length > 0 ? (
                  awayPlayers.map(renderPlayerCard)
                ) : (
                  <p className="player-stats-team-empty">
                    Игроков Dire пока нет.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      <section id="hud-settings" className="hud-settings-panel">
        <div className="hud-settings-header">
          <div className="hud-settings-intro">
            <h3>Настройки Dota HUD</h3>
            <p>
              Здесь оператор выбирает режим overlay, игрока, статистику, тему и
              webcam-блоки. OBS получает эти настройки с backend.
            </p>
          </div>

          <span className={`hud-save-status hud-save-status-${hudSaveState}`}>
            {HUD_SAVE_STATUS_LABELS[hudSaveState]}
          </span>
        </div>

        <div className="hud-section">
          <div className="hud-settings-grid">
            <label>
              <span>Overlay screen</span>
              <select
                value={hudMode}
                onChange={(event) => {
                  setHudMode(event.target.value as HudMode);
                  markHudUnsaved();
                }}
              >
                <option value="full">Main In-Game Overlay</option>
                <option value="teams">Match / Intro Screen</option>
                <option value="caster">Caster Screen</option>
                <option value="pause">Waiting / Info Screen</option>
                <option value="player">Player Popup</option>
              </select>
            </label>

            <div className="overlay-screen-list">
              <span>Дополнительные overlay screens</span>

              {tournamentId ? (
                <div className="overlay-screen-actions">
                  <button
                    type="button"
                    className="overlay-screen-button"
                    onClick={() =>
                      copyToClipboard(
                        tournamentBracketOverlayUrl,
                        "Bracket overlay URL copied"
                      )
                    }
                  >
                    Copy Bracket
                  </button>

                  <button
                    type="button"
                    className="overlay-screen-button"
                    onClick={() => openExternalPath(tournamentBracketOverlayPath)}
                  >
                    Open Bracket
                  </button>

                  <button
                    type="button"
                    className="overlay-screen-button"
                    onClick={() =>
                      copyToClipboard(
                        tournamentScheduleOverlayUrl,
                        "Schedule overlay URL copied"
                      )
                    }
                  >
                    Copy Schedule
                  </button>

                  <button
                    type="button"
                    className="overlay-screen-button"
                    onClick={() => openExternalPath(tournamentScheduleOverlayPath)}
                  >
                    Open Schedule
                  </button>

                  <button
                    type="button"
                    className="overlay-screen-button"
                    onClick={() =>
                      copyToClipboard(
                        tournamentStandingsOverlayUrl,
                        "Standings overlay URL copied"
                      )
                    }
                  >
                    Copy Standings
                  </button>

                  <button
                    type="button"
                    className="overlay-screen-button"
                    onClick={() => openExternalPath(tournamentStandingsOverlayPath)}
                  >
                    Open Standings
                  </button>
                </div>
              ) : (
                <p>Турнирные оверлеи доступны для матчей внутри турнира.</p>
              )}
            </div>

            <label>
              <span>Игрок для player card</span>
              <select
                value={selectedPlayerId}
                onChange={(event) => {
                  setSelectedPlayerId(event.target.value);
                  markHudUnsaved();
                }}
              >
                <option value="">Нет выбранного игрока</option>
                {players.map((player) => (
                  <option key={player.id} value={player.id}>
                    {getTeamLabel(player, homeTeam, awayTeam)} - {player.player_name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Набор статистики</span>
              <select
                value={selectedStatsMode}
                onChange={(event) => {
                  setSelectedStatsMode(event.target.value as HudStatsMode);
                  markHudUnsaved();
                }}
              >
                <option value="full">Полный: KDA + ценность + ластхиты</option>
                <option value="combat">Бой: KDA + герой + роль</option>
                <option value="economy">Экономика: ценность + ластхиты</option>
              </select>
            </label>

            <label>
              <span>Тема HUD</span>
              <select
                value={hudTheme}
                onChange={(event) => {
                  setHudTheme(event.target.value as HudTheme);
                  markHudUnsaved();
                }}
              >
                <option value="red">Красная / стиль Dire</option>
                <option value="blue">Синяя / кибер-стиль</option>
                <option value="gold">Золотая / стиль события</option>
              </select>
            </label>
          </div>
        </div>

        <div className="hud-section hud-compact-card">
          <div className="hud-subsection-header">
            <div>
              <h4>Caster / Waiting screens</h4>
              <p>
                Настройки для большого camera feed и заставки перед матчем в OBS.
              </p>
            </div>
          </div>

          <div className="hud-broadcast-grid">
            <label>
              <span>Caster camera URL</span>
              <input
                value={casterCameraUrl}
                onChange={(event) => {
                  setCasterCameraUrl(event.target.value);
                  markHudUnsaved();
                }}
                placeholder="DuoNinja / OBS NDI browser URL"
              />
            </label>

            <label>
              <span>Waiting stage</span>
              <input
                value={waitingStageLabel}
                onChange={(event) => {
                  setWaitingStageLabel(event.target.value);
                  markHudUnsaved();
                }}
                placeholder="Final, Semi final, Group A"
              />
            </label>

            <label>
              <span>Waiting timer</span>
              <input
                value={waitingTimerInput}
                onChange={(event) => {
                  setWaitingTimerInput(event.target.value);
                  markHudUnsaved();
                }}
                placeholder="10:00 или пусто = матчевый таймер"
              />
            </label>
          </div>
        </div>

        <div className="hud-section">
          <div className="hud-subsection-header">
            <h4>Webcams</h4>
          </div>

          <label className="hud-checkbox-row">
            <input
              type="checkbox"
              checked={showWebcams}
              onChange={(event) => {
                setShowWebcams(event.target.checked);
                markHudUnsaved();
              }}
            />
            <span>Показывать webcam blocks в HUD</span>
          </label>

          <div className="hud-compact-card">
            <div className="hud-subsection-header">
              <div>
                <h4>DuoNinja camera receiver</h4>
                <p>
                  Вставьте URL вебки напротив игрока. HUD покажет видео выбранного
                  игрока без отдельной страницы подключения.
                </p>
              </div>
            </div>

            {players.length === 0 ? (
              <p className="hud-camera-empty">
                Добавьте игроков выше, чтобы назначить URL вебки каждому игроку.
              </p>
            ) : (
              <div className="hud-camera-receiver-list">
                {players.map((player) => (
                  <label key={player.id} className="hud-camera-receiver-row">
                    <span>
                      {getTeamLabel(player, homeTeam, awayTeam)} /{" "}
                      {player.player_name || "Новый игрок"}
                    </span>
                    <input
                      value={playerCameraUrls[player.id] ?? ""}
                      onChange={(event) =>
                        updatePlayerCameraUrl(player.id, event.target.value)
                      }
                      placeholder="DuoNinja video URL"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="hud-section hud-compact-card">
          <div className="hud-subsection-header">
            <div>
              <h4>Broadcast Setup</h4>
              <p>Recommended OBS settings: Browser Source, 1920 x 1080.</p>
            </div>
          </div>

          <div className="hud-broadcast-grid">
            <label>
              <span>OBS URL</span>
              <input value={obsUrl} readOnly />
            </label>

            <label>
              <span>Preview URL</span>
              <input value={previewUrl} readOnly />
            </label>
          </div>

          <div className="hud-broadcast-actions">
            <button
              type="button"
              className="hud-secondary-button"
              onClick={() => copyToClipboard(obsUrl, "OBS URL copied")}
            >
              Copy OBS URL
            </button>

            <button
              type="button"
              className="hud-secondary-button"
              onClick={() => openExternalPath(overlayPath)}
            >
              Open OBS Overlay
            </button>

            <button
              type="button"
              className="hud-secondary-button"
              onClick={() => openExternalPath(previewPath)}
            >
              Open Preview
            </button>
          </div>
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className="save-button"
            onClick={handleSave}
            disabled={hudSaveState === "saving"}
          >
            Сохранить настройки HUD
          </button>

          <button
            type="button"
            className="hud-reset-button"
            onClick={handleResetHudSettings}
            disabled={hudSaveState === "saving"}
          >
            Reset HUD settings
          </button>

          <span className={`hud-save-status hud-save-status-${hudSaveState}`}>
            {HUD_SAVE_STATUS_LABELS[hudSaveState]}
          </span>
        </div>
      </section>

      <section className="gsi-status-panel">
        <div className="gsi-status-header">
          <h2>Dota 2 — GSI Live Connection</h2>
          <p>
            Place <code>gamestate_integration_streamhud.cfg</code> in Dota 2 cfg folder.
            The HUD overlay will receive the player nickname in real-time.
          </p>
        </div>
        <div className="gsi-status-info">
          <span className={`gsi-status-dot ${gsiConnected ? "gsi-connected" : "gsi-disconnected"}`} />
          <strong>{gsiConnected ? "Connected" : "Disconnected"}</strong>
          {gsiNickname && <span className="gsi-nickname-label">Player: <strong>{gsiNickname}</strong></span>}
          <span className="gsi-nickname-label">
            Hero: <strong>{observedHeroName}</strong>
          </span>
          <span className="gsi-nickname-label">
            Team: <strong>{observedTeamName}</strong>
          </span>
          {observedSlot !== null && observedSlot !== undefined && (
            <span className="gsi-nickname-label">
              Slot: <strong>{observedSlot}</strong>
            </span>
          )}
        </div>

        <div className="gsi-debug-panel">
          <div className="gsi-debug-header">
            <span>GSI debug</span>
            <a href={gsiDebugUrl} target="_blank" rel="noreferrer">
              Open JSON
            </a>
          </div>

          <div className="gsi-debug-grid">
            <div>
              <span>Sent to site</span>
              <strong>{gsiDebugObserved?.nickname || gsiNickname || "-"}</strong>
              <small>
                {normalizeGsiHeroName(gsiDebugObserved?.hero_name || (gsiState?.hero as GsiHero | undefined)?.name)} /{" "}
                {gsiDebugObserved?.team || "team unknown"} / slot{" "}
                {gsiDebugObserved?.player_slot ?? observedSlot ?? "-"}
              </small>
            </div>

            <div>
              <span>Dota top-level player</span>
              <strong>{gsiDebugTopPlayer?.name || "-"}</strong>
              <small>
                {gsiDebugTopPlayer?.team || gsiDebugTopPlayer?.team_name || "team unknown"} / slot{" "}
                {gsiDebugTopPlayer?.player_slot ?? gsiDebugTopPlayer?.slot ?? "-"}
              </small>
            </div>

            <div>
              <span>Dota top-level hero</span>
              <strong>{normalizeGsiHeroName(gsiDebugTopHero?.name)}</strong>
              <small>
                id {gsiDebugTopHero?.id ?? "-"} / last update {gsiDebugLastUpdate}
              </small>
            </div>
          </div>

          <div className="gsi-debug-players">
            <span>Allplayers diagnostic ({gsiDebugPlayers.length})</span>
            <div>
              {gsiDebugPlayers.slice(0, 10).map((player) => (
                <code key={`${player.key}-${player.name}-${player.hero_name}`}>
                  {player.key}: {player.name || "-"} /{" "}
                  {normalizeGsiHeroName(player.hero_name || undefined)}
                </code>
              ))}
              {gsiDebugPlayers.length === 0 && (
                <code>Dota observer GSI usually sends top-level hero/player only</code>
              )}
            </div>
          </div>
        </div>
      </section>

      {copyMessage && <p className="saved-message">{copyMessage}</p>}
      {savedMessage && <p className="saved-message">{savedMessage}</p>}
    </main>
  );
}

export default MatchControl;
