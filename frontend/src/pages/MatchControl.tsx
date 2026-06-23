import { Link, useParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type BackendMatch,
  createPlayerStatsRequest,
  deletePlayerStatsRequest,
  getGameStateRequest,
  getOverlayConfigRequest,
  getPlayersRequest,
  type MatchStatus,
  updateOverlayConfigRequest,
  updateMatchRequest,
  updateScoreRequest,
  updateTimerRequest,
  type BackendPlayerStats,
  type HudMode,
  type HudStatsMode,
  type HudTheme,
  type OverlayConfig,
  type PlayerStatsCreatePayload,
  updatePlayerStatsRequest,
} from "../api/client";
import "./MatchControl.css";

type PlayerTeam = "home" | "away";

type PlayerStatsDraft = {
  id: string;
  match_id: string;
  player_name: string;
  team: PlayerTeam;
  role: string;
  hero: string;
  goals: number;
  assists: number;
  yellow_cards: number;
  red_cards: number;
  shots: number;
  shots_on_target: number;
  isNew?: boolean;
};

type HudOverlaySettings = {
  homeCameraUrl: string;
  awayCameraUrl: string;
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

const DEMO_HOME_PLAYERS = [
  { player_name: "Apex", role: "Мид", hero: "Invoker", goals: 14, assists: 2, red_cards: 0, shots: 10400, shots_on_target: 126 },
  { player_name: "Mars", role: "Оффлейн", hero: "Mars", goals: 0, assists: 1, red_cards: 0, shots: 7200, shots_on_target: 82 },
  { player_name: "Falcon", role: "Поддержка", hero: "Crystal Maiden", goals: 1, assists: 12, red_cards: 3, shots: 5200, shots_on_target: 22 },
  { player_name: "CoreOne", role: "Керри", hero: "Juggernaut", goals: 7, assists: 4, red_cards: 2, shots: 12800, shots_on_target: 164 },
  { player_name: "Rubick", role: "Роум", hero: "Rubick", goals: 2, assists: 10, red_cards: 4, shots: 6100, shots_on_target: 38 },
];

const DEMO_AWAY_PLAYERS = [
  { player_name: "Wolf", role: "Оффлейн", hero: "Mars", goals: 3, assists: 9, red_cards: 4, shots: 9100, shots_on_target: 88 },
  { player_name: "Hex", role: "Роум", hero: "Rubick", goals: 2, assists: 11, red_cards: 5, shots: 6100, shots_on_target: 35 },
  { player_name: "Blade", role: "Керри", hero: "Phantom Assassin", goals: 6, assists: 3, red_cards: 2, shots: 11900, shots_on_target: 151 },
  { player_name: "Nova", role: "Мид", hero: "Lina", goals: 5, assists: 8, red_cards: 3, shots: 10800, shots_on_target: 132 },
  { player_name: "Shade", role: "Поддержка", hero: "Disruptor", goals: 1, assists: 13, red_cards: 6, shots: 4700, shots_on_target: 18 },
];

function getHudSettingsStorageKey(matchId: string) {
  return `streamhud-hud-settings-${matchId || "match-1"}`;
}

function overlayConfigToSettings(config: OverlayConfig): HudOverlaySettings {
  return {
    homeCameraUrl: config.home_camera_url,
    awayCameraUrl: config.away_camera_url,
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
    hero: player.hero,
    goals: player.goals,
    assists: player.assists,
    yellow_cards: 0,
    red_cards: player.red_cards,
    shots: player.shots,
    shots_on_target: player.shots_on_target,
  };
}

function normalizePlayerTeam(team: string): PlayerTeam {
  return team === "away" ? "away" : "home";
}

function playerToDraft(player: BackendPlayerStats): PlayerStatsDraft {
  return {
    ...player,
    team: normalizePlayerTeam(player.team),
    role: player.role || "Неизвестно",
    hero: player.hero || "Неизвестно",
  };
}

function createEmptyPlayer(matchId: string, team: PlayerTeam): PlayerStatsDraft {
  return {
    id: `new-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    match_id: matchId,
    player_name: "",
    team,
    role: "",
    hero: "",
    goals: 0,
    assists: 0,
    yellow_cards: 0,
    red_cards: 0,
    shots: 0,
    shots_on_target: 0,
    isNew: true,
  };
}

function getTeamLabel(player: BackendPlayerStats, homeTeam: string, awayTeam: string) {
  if (player.team === "home") return homeTeam;
  if (player.team === "away") return awayTeam;
  return player.team;
}

function MatchControl() {
  const { matchId } = useParams();
  const apiMatchId = matchId || "match-1";
  const timerSecondsRef = useRef(0);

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

  const [homeCameraUrl, setHomeCameraUrl] = useState("");
  const [awayCameraUrl, setAwayCameraUrl] = useState("");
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
  const radiantCameraPath = `/player-camera/${apiMatchId}/radiant`;
  const direCameraPath = `/player-camera/${apiMatchId}/dire`;

  const buildFullUrl = useCallback((path: string) => {
    return `${window.location.origin}${path}`;
  }, []);

  const obsUrl = buildFullUrl(overlayPath);
  const previewUrl = buildFullUrl(previewPath);
  const tournamentBracketOverlayUrl = tournamentBracketOverlayPath
    ? buildFullUrl(tournamentBracketOverlayPath)
    : "";
  const tournamentScheduleOverlayUrl = tournamentScheduleOverlayPath
    ? buildFullUrl(tournamentScheduleOverlayPath)
    : "";
  const radiantCameraUrl = buildFullUrl(radiantCameraPath);
  const direCameraUrl = buildFullUrl(direCameraPath);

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
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadHudSettings() {
      const localSettings = readHudSettings(apiMatchId);

      setHomeCameraUrl(localSettings.homeCameraUrl);
      setAwayCameraUrl(localSettings.awayCameraUrl);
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

  useEffect(() => {
    timerSecondsRef.current = timerSeconds;
  }, [timerSeconds]);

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

  const updateBackendScore = async (nextScoreA: number, nextScoreB: number) => {
    setScoreA(nextScoreA);
    setScoreB(nextScoreB);

    try {
      await updateScoreRequest(apiMatchId, nextScoreA, nextScoreB);
      setBackendMessage("Счёт сохранён на сервере");
    } catch {
      setBackendMessage("Счёт изменён на странице, но не сохранился на сервере");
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
    const safeSelectedPlayerId = selectedPlayerExists
      ? selectedPlayerId
      : players[0]?.id || selectedPlayerId;

    const nextSettings: HudOverlaySettings = {
      homeCameraUrl,
      awayCameraUrl,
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
      | "goals"
      | "red_cards"
      | "assists"
      | "shots"
      | "shots_on_target",
    value: string
  ) => {
    const parsedValue = Number(value);
    const safeValue = Number.isFinite(parsedValue)
      ? Math.max(0, parsedValue)
      : 0;

    updatePlayerField(playerId, field, safeValue);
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
        player.goals,
        player.red_cards,
        player.assists,
        player.shots,
        player.shots_on_target,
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
    hero: player.hero.trim() || "Неизвестно",
    goals: Math.max(0, player.goals),
    assists: Math.max(0, player.assists),
    yellow_cards: 0,
    red_cards: Math.max(0, player.red_cards),
    shots: Math.max(0, player.shots),
    shots_on_target: Math.max(0, player.shots_on_target),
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
    } catch {
      setStatsSaveState("failed");
      setStatsError("Не удалось сохранить статистику.");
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
            value={player.hero}
            onChange={(event) =>
              updatePlayerField(player.id, "hero", event.target.value)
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
            value={player.goals}
            onChange={(event) =>
              updatePlayerNumberField(player.id, "goals", event.target.value)
            }
          />
        </label>

        <label>
          <span>Смерти</span>
          <input
            type="number"
            min="0"
            value={player.red_cards}
            onChange={(event) =>
              updatePlayerNumberField(player.id, "red_cards", event.target.value)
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
            value={player.shots}
            onChange={(event) =>
              updatePlayerNumberField(player.id, "shots", event.target.value)
            }
          />
        </label>

        <label>
          <span>Ластхиты</span>
          <input
            type="number"
            min="0"
            value={player.shots_on_target}
            onChange={(event) =>
              updatePlayerNumberField(
                player.id,
                "shots_on_target",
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

      <section className="score-board">
        <div className="score-team score-team-a">
          <h2>{homeTeam}</h2>

          <div className="score-actions">
            <button
              type="button"
              onClick={() => updateBackendScore(scoreA + 1, scoreB)}
            >
              +1
            </button>

            <button
              type="button"
              onClick={() =>
                updateBackendScore(Math.max(0, scoreA - 1), scoreB)
              }
            >
              -1
            </button>
          </div>
        </div>

        <div className="main-score" aria-label={`Счёт ${scoreA} : ${scoreB}`}>
          <span className="main-score-home">{scoreA}</span>
          <span className="main-score-divider">:</span>
          <span className="main-score-away">{scoreB}</span>
        </div>

        <div className="score-team score-team-b">
          <h2>{awayTeam}</h2>

          <div className="score-actions">
            <button
              type="button"
              onClick={() => updateBackendScore(scoreA, scoreB + 1)}
            >
              +1
            </button>

            <button
              type="button"
              onClick={() =>
                updateBackendScore(scoreA, Math.max(0, scoreB - 1))
              }
            >
              -1
            </button>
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

          <div className="hud-settings-grid hud-settings-grid-two">
            <label>
              <span>URL камеры Radiant</span>
              <input
                value={homeCameraUrl}
                onChange={(event) => {
                  setHomeCameraUrl(event.target.value);
                  markHudUnsaved();
                }}
                placeholder="https://... или /mock-player-1.mp4"
              />
            </label>

            <label>
              <span>URL камеры Dire</span>
              <input
                value={awayCameraUrl}
                onChange={(event) => {
                  setAwayCameraUrl(event.target.value);
                  markHudUnsaved();
                }}
                placeholder="https://... или /mock-player-2.mp4"
              />
            </label>
          </div>

          <div className="hud-compact-card">
            <div className="hud-subsection-header">
              <div>
                <h4>Player camera links</h4>
                <p>Отправьте эти ссылки игрокам, чтобы они подключили вебку к HUD.</p>
              </div>
            </div>

            <div className="hud-link-list">
              <div className="hud-link-row">
                <label>
                  <span>Radiant camera</span>
                  <input value={radiantCameraUrl} readOnly />
                </label>
                <button
                  type="button"
                  className="hud-secondary-button"
                  onClick={() => copyToClipboard(radiantCameraUrl, "Radiant camera URL copied")}
                >
                  Copy
                </button>
                <button
                  type="button"
                  className="hud-secondary-button"
                  onClick={() => openExternalPath(radiantCameraPath)}
                >
                  Open
                </button>
              </div>

              <div className="hud-link-row">
                <label>
                  <span>Dire camera</span>
                  <input value={direCameraUrl} readOnly />
                </label>
                <button
                  type="button"
                  className="hud-secondary-button"
                  onClick={() => copyToClipboard(direCameraUrl, "Dire camera URL copied")}
                >
                  Copy
                </button>
                <button
                  type="button"
                  className="hud-secondary-button"
                  onClick={() => openExternalPath(direCameraPath)}
                >
                  Open
                </button>
              </div>
            </div>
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

      {copyMessage && <p className="saved-message">{copyMessage}</p>}
      {savedMessage && <p className="saved-message">{savedMessage}</p>}
    </main>
  );
}

export default MatchControl;
