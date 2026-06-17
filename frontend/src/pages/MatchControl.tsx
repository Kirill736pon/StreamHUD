import { Link, useLocation, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  createPlayerStatsRequest,
  getGameStateRequest,
  getOverlayConfigRequest,
  getPlayersRequest,
  updateOverlayConfigRequest,
  updateScoreRequest,
  type BackendPlayerStats,
  type HudMode,
  type HudStatsMode,
  type HudTheme,
  type OverlayConfig,
} from "../api/client";
import "./MatchControl.css";

type HudOverlaySettings = {
  homeCameraUrl: string;
  awayCameraUrl: string;
  theme: HudTheme;
  selectedPlayerId: string;
  selectedStatsMode: HudStatsMode;
  showWebcams: boolean;
  hudMode: HudMode;
};

const DEFAULT_HUD_SETTINGS: HudOverlaySettings = {
  homeCameraUrl: "",
  awayCameraUrl: "",
  theme: "red",
  selectedPlayerId: "",
  selectedStatsMode: "full",
  showWebcams: true,
  hudMode: "full",
};

const DEMO_HOME_PLAYERS = [
  { player_name: "Apex", goals: 14, assists: 2, red_cards: 0, shots: 104, shots_on_target: 126 },
  { player_name: "Mars", goals: 0, assists: 1, red_cards: 0, shots: 72, shots_on_target: 82 },
  { player_name: "Falcon", goals: 1, assists: 12, red_cards: 3, shots: 52, shots_on_target: 22 },
  { player_name: "CoreOne", goals: 7, assists: 4, red_cards: 2, shots: 128, shots_on_target: 164 },
  { player_name: "Rubick", goals: 2, assists: 10, red_cards: 4, shots: 61, shots_on_target: 38 },
];

const DEMO_AWAY_PLAYERS = [
  { player_name: "Wolf", goals: 3, assists: 9, red_cards: 4, shots: 91, shots_on_target: 88 },
  { player_name: "Hex", goals: 2, assists: 11, red_cards: 5, shots: 61, shots_on_target: 35 },
  { player_name: "Blade", goals: 6, assists: 3, red_cards: 2, shots: 119, shots_on_target: 151 },
  { player_name: "Nova", goals: 5, assists: 8, red_cards: 3, shots: 108, shots_on_target: 132 },
  { player_name: "Shade", goals: 1, assists: 13, red_cards: 6, shots: 47, shots_on_target: 18 },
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

function getRoundLabel(roundName: string) {
  const normalizedRoundName = roundName.toLowerCase();

  if (normalizedRoundName.includes("quarter")) return "Четвертьфинал";
  if (normalizedRoundName.includes("semi")) return "Полуфинал";
  if (normalizedRoundName.includes("final")) return "Финал";

  return roundName;
}

function createPlayerDraft(
  matchId: string,
  team: "home" | "away",
  player: (typeof DEMO_HOME_PLAYERS)[number]
) {
  return {
    match_id: matchId,
    team,
    player_name: player.player_name,
    goals: player.goals,
    assists: player.assists,
    yellow_cards: 0,
    red_cards: player.red_cards,
    shots: player.shots,
    shots_on_target: player.shots_on_target,
  };
}

function getTeamLabel(player: BackendPlayerStats, homeTeam: string, awayTeam: string) {
  if (player.team === "home") return homeTeam;
  if (player.team === "away") return awayTeam;
  return player.team;
}

function MatchControl() {
  const { matchId } = useParams();
  const location = useLocation();
  const apiMatchId = matchId || "match-1";

  const [homeTeam, setHomeTeam] = useState("Команда 1");
  const [awayTeam, setAwayTeam] = useState("Команда 2");
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [tournamentId, setTournamentId] = useState<string | null>(null);
  const [roundName, setRoundName] = useState("Матч");
  const [backendMessage, setBackendMessage] = useState("");

  const [homeCameraUrl, setHomeCameraUrl] = useState("");
  const [awayCameraUrl, setAwayCameraUrl] = useState("");
  const [hudTheme, setHudTheme] = useState<HudTheme>("red");
  const [selectedPlayerId, setSelectedPlayerId] = useState("");
  const [selectedStatsMode, setSelectedStatsMode] = useState<HudStatsMode>("full");
  const [showWebcams, setShowWebcams] = useState(true);
  const [hudMode, setHudMode] = useState<HudMode>("full");

  const [players, setPlayers] = useState<BackendPlayerStats[]>([]);
  const [savedMessage, setSavedMessage] = useState("");

  const selectedPlayerExists = useMemo(() => {
    return players.some((player) => player.id === selectedPlayerId);
  }, [players, selectedPlayerId]);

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
        saveHudSettings(apiMatchId, backendSettings);
      } catch {
        if (!isCancelled) {
          setBackendMessage(
            "Настройки HUD взяты из браузера. Backend config пока недоступен."
          );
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
        let loadedPlayers = await getPlayersRequest(apiMatchId);

        if (loadedPlayers.length === 0) {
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

          loadedPlayers = createdPlayers;
        }

        if (isCancelled) {
          return;
        }

        setPlayers(loadedPlayers);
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
    if (location.hash !== "#hud-settings") {
      return;
    }

    window.setTimeout(() => {
      document.getElementById("hud-settings")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  }, [location.hash]);

  useEffect(() => {
    let isCancelled = false;

    async function loadMatchFromBackend() {
      try {
        const backendMatch = await getGameStateRequest(apiMatchId);

        if (isCancelled) {
          return;
        }

        setHomeTeam(backendMatch.home_team);
        setAwayTeam(backendMatch.away_team);
        setScoreA(backendMatch.home_score);
        setScoreB(backendMatch.away_score);
        setTournamentId(backendMatch.tournament_id || null);
        setRoundName(getRoundLabel(backendMatch.round_name || "Матч"));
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
  }, [apiMatchId]);

  const score = useMemo(() => {
    return `[${scoreA} : ${scoreB}]`;
  }, [scoreA, scoreB]);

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

    try {
      await updateOverlayConfigRequest(
        apiMatchId,
        settingsToOverlayConfig(nextSettings)
      );

      setSavedMessage(
        "Настройки HUD сохранены на backend. OBS overlay обновится автоматически."
      );
    } catch {
      setSavedMessage(
        "Настройки сохранены только в браузере. OBS не обновится, пока backend config недоступен."
      );
    }

    window.setTimeout(() => {
      setSavedMessage("");
    }, 3000);
  };

  return (
    <main className="match-control-page">
      <header className="match-control-header">
        <div>
          <h1>Управление матчем</h1>
          <p>{roundName}</p>
        </div>

        <Link
          to={tournamentId ? `/tournaments/${tournamentId}/matches` : "/"}
          className="match-control-back"
        >
          ← Назад к матчам
        </Link>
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

        <div className="main-score">{score}</div>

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

      <section id="hud-settings" className="hud-settings-panel">
        <div className="hud-settings-intro">
          <h3>Настройки Dota HUD</h3>
          <p>
            Здесь оператор выбирает режим overlay, игрока, статистику, тему и
            webcam-блоки. OBS получает эти настройки с backend.
          </p>
        </div>

        <div className="hud-settings-grid">
          <label>
            <span>HUD mode</span>
            <select
              value={hudMode}
              onChange={(event) => setHudMode(event.target.value as HudMode)}
            >
              <option value="full">Full HUD - игровой overlay</option>
              <option value="player">Player Card - карточка игрока</option>
              <option value="teams">Teams Intro - команды</option>
              <option value="pause">Pause Screen - пауза</option>
            </select>
          </label>

          <label>
            <span>Игрок для player card</span>
            <select
              value={selectedPlayerId}
              onChange={(event) => setSelectedPlayerId(event.target.value)}
            >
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
              onChange={(event) =>
                setSelectedStatsMode(event.target.value as HudStatsMode)
              }
            >
              <option value="full">Full: KDA + Net Worth + Last Hits</option>
              <option value="combat">Combat: KDA + Hero + Role</option>
              <option value="economy">Economy: Net Worth + Last Hits</option>
            </select>
          </label>

          <label>
            <span>HUD theme</span>
            <select
              value={hudTheme}
              onChange={(event) => setHudTheme(event.target.value as HudTheme)}
            >
              <option value="red">Red / Dire style</option>
              <option value="blue">Blue / Cyber style</option>
              <option value="gold">Gold / Event style</option>
            </select>
          </label>
        </div>

        <label className="hud-checkbox-row">
          <input
            type="checkbox"
            checked={showWebcams}
            onChange={(event) => setShowWebcams(event.target.checked)}
          />
          <span>Показывать webcam blocks в HUD</span>
        </label>

        <div className="hud-settings-grid">
          <label>
            <span>Radiant webcam URL</span>
            <input
              value={homeCameraUrl}
              onChange={(event) => setHomeCameraUrl(event.target.value)}
              placeholder="https://... или /mock-player-1.mp4"
            />
          </label>

          <label>
            <span>Dire webcam URL</span>
            <input
              value={awayCameraUrl}
              onChange={(event) => setAwayCameraUrl(event.target.value)}
              placeholder="https://... или /mock-player-2.mp4"
            />
          </label>
        </div>
      </section>

      <section className="match-control-footer">
        <button type="button" className="save-button" onClick={handleSave}>
          Сохранить настройки HUD
        </button>

        <Link to={`/overlay-preview/${apiMatchId}`} className="overlay-link">
          Предпросмотр HUD
        </Link>

        <a
          href={`/overlay/${apiMatchId}`}
          className="overlay-link"
          target="_blank"
          rel="noreferrer"
        >
          Чистый HUD для OBS
        </a>
      </section>

      {savedMessage && <p className="saved-message">{savedMessage}</p>}
    </main>
  );
}

export default MatchControl;
