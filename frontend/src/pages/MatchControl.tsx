import { Link, useLocation, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  getGameStateRequest,
  getOverlayConfigRequest,
  updateOverlayConfigRequest,
  updateScoreRequest,
  type HudStatsMode,
  type HudTheme,
  type OverlayConfig,
} from "../api/client";
import "./MatchControl.css";

type Player = {
  id: string;
  label: string;
  name: string;
  profileId: string;
  team: "radiant" | "dire";
  nickname: string;
  role: string;
  hero: string;
};

type HudOverlaySettings = {
  homeCameraUrl: string;
  awayCameraUrl: string;
  theme: HudTheme;
  selectedPlayerId: string;
  selectedStatsMode: HudStatsMode;
  showWebcams: boolean;
};

const DEFAULT_HUD_SETTINGS: HudOverlaySettings = {
  homeCameraUrl: "",
  awayCameraUrl: "",
  theme: "red",
  selectedPlayerId: "radiant-1",
  selectedStatsMode: "full",
  showWebcams: true,
};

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

function createPlayers(team: "radiant" | "dire"): Player[] {
  const radiantPlayers = [
    { nickname: "Apex", role: "Mid", hero: "Invoker" },
    { nickname: "Mars", role: "Offlane", hero: "Mars" },
    { nickname: "Falcon", role: "Support", hero: "Crystal Maiden" },
    { nickname: "CoreOne", role: "Carry", hero: "Juggernaut" },
    { nickname: "Rubick", role: "Roam", hero: "Rubick" },
  ];

  const direPlayers = [
    { nickname: "Wolf", role: "Offlane", hero: "Mars" },
    { nickname: "Hex", role: "Roam", hero: "Rubick" },
    { nickname: "Blade", role: "Carry", hero: "Phantom Assassin" },
    { nickname: "Nova", role: "Mid", hero: "Lina" },
    { nickname: "Shade", role: "Support", hero: "Disruptor" },
  ];

  const sourcePlayers = team === "radiant" ? radiantPlayers : direPlayers;
  const prefix = team === "radiant" ? "radiant" : "dire";

  return sourcePlayers.map((player, index) => ({
    id: `${prefix}-${index + 1}`,
    label: `Игрок ${index + 1}`,
    name: player.nickname,
    profileId: index === 0 ? "player-a1" : "player-a2",
    team,
    nickname: player.nickname,
    role: player.role,
    hero: player.hero,
  }));
}

function getRoundLabel(roundName: string) {
  const normalizedRoundName = roundName.toLowerCase();

  if (normalizedRoundName.includes("quarter")) return "Четвертьфинал";
  if (normalizedRoundName.includes("semi")) return "Полуфинал";
  if (normalizedRoundName.includes("final")) return "Финал";

  return roundName;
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
  const [selectedPlayerId, setSelectedPlayerId] = useState("radiant-1");
  const [selectedStatsMode, setSelectedStatsMode] =
    useState<HudStatsMode>("full");
  const [showWebcams, setShowWebcams] = useState(true);

  const [teamAPlayers, setTeamAPlayers] = useState<Player[]>(
    createPlayers("radiant")
  );

  const [teamBPlayers, setTeamBPlayers] = useState<Player[]>(
    createPlayers("dire")
  );

  const [savedMessage, setSavedMessage] = useState("");

  const hudPlayerOptions = useMemo(() => {
    return [...teamAPlayers, ...teamBPlayers];
  }, [teamAPlayers, teamBPlayers]);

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

  const updatePlayerName = (
    team: "A" | "B",
    playerId: string,
    newName: string
  ) => {
    const updatePlayer = (player: Player) =>
      player.id === playerId
        ? { ...player, name: newName, nickname: newName || player.nickname }
        : player;

    if (team === "A") {
      setTeamAPlayers((players) => players.map(updatePlayer));
      return;
    }

    setTeamBPlayers((players) => players.map(updatePlayer));
  };

  const handleSave = async () => {
    const nextSettings: HudOverlaySettings = {
      homeCameraUrl,
      awayCameraUrl,
      theme: hudTheme,
      selectedPlayerId,
      selectedStatsMode,
      showWebcams,
    };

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

      <section className="teams-grid">
        <article className="team-panel team-panel-a">
          <div className="team-panel-title">
            <h3>Команда А - Состав</h3>
          </div>

          <div className="players-list">
            {teamAPlayers.map((player) => (
              <label key={player.id} className="player-row">
                <span>{player.label}</span>

                <input
                  value={player.name}
                  onChange={(event) =>
                    updatePlayerName("A", player.id, event.target.value)
                  }
                  placeholder="Введите имя →"
                />

                <Link
                  to={`/players/${player.profileId}`}
                  className="player-profile-link"
                >
                  Профиль
                </Link>
              </label>
            ))}
          </div>
        </article>

        <article className="team-panel team-panel-b">
          <div className="team-panel-title">
            <h3>Команда Б - Состав</h3>
          </div>

          <div className="players-list">
            {teamBPlayers.map((player) => (
              <label key={player.id} className="player-row">
                <span>{player.label}</span>

                <input
                  value={player.name}
                  onChange={(event) =>
                    updatePlayerName("B", player.id, event.target.value)
                  }
                  placeholder="Введите имя →"
                />

                <Link
                  to={`/players/${player.profileId}`}
                  className="player-profile-link"
                >
                  Профиль
                </Link>
              </label>
            ))}
          </div>
        </article>
      </section>

      <section id="hud-settings" className="hud-settings-panel">
        <div className="hud-settings-intro">
          <h3>Настройки Dota HUD</h3>
          <p>
            Здесь оператор выбирает, кого и что показывать в overlay. После
            сохранения настройки уходят на backend, поэтому OBS увидит изменения.
          </p>
        </div>

        <div className="hud-settings-grid">
          <label>
            <span>Игрок для player card</span>
            <select
              value={selectedPlayerId}
              onChange={(event) => setSelectedPlayerId(event.target.value)}
            >
              {hudPlayerOptions.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.team === "radiant" ? homeTeam : awayTeam} -{" "}
                  {player.nickname} / {player.role}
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
          Сохранить изменения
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