import { Link, useLocation, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { getGameStateRequest, updateScoreRequest } from "../api/client";
import "./MatchControl.css";

type Player = {
  id: string;
  label: string;
  name: string;
  profileId: string;
};

type HudTheme = "red" | "blue" | "gold";

type HudOverlaySettings = {
  homeCameraUrl: string;
  awayCameraUrl: string;
  theme: HudTheme;
};

const DEFAULT_HUD_SETTINGS: HudOverlaySettings = {
  homeCameraUrl: "",
  awayCameraUrl: "",
  theme: "red",
};

function getHudSettingsStorageKey(matchId: string) {
  return `streamhud-hud-settings-${matchId || "match-1"}`;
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

function createPlayers(prefix: string): Player[] {
  return Array.from({ length: 5 }, (_, index) => ({
    id: `${prefix}-${index + 1}`,
    label: `Игрок ${index + 1}`,
    name: "",
    profileId: index === 0 ? "player-a1" : "player-a2",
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

  const [teamAPlayers, setTeamAPlayers] = useState<Player[]>(
    createPlayers("team-a")
  );

  const [teamBPlayers, setTeamBPlayers] = useState<Player[]>(
    createPlayers("team-b")
  );

  const [savedMessage, setSavedMessage] = useState("");

  useEffect(() => {
    const storedSettings = readHudSettings(apiMatchId);
    setHomeCameraUrl(storedSettings.homeCameraUrl);
    setAwayCameraUrl(storedSettings.awayCameraUrl);
    setHudTheme(storedSettings.theme);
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
    if (team === "A") {
      setTeamAPlayers((players) =>
        players.map((player) =>
          player.id === playerId ? { ...player, name: newName } : player
        )
      );

      return;
    }

    setTeamBPlayers((players) =>
      players.map((player) =>
        player.id === playerId ? { ...player, name: newName } : player
      )
    );
  };

  const handleSave = () => {
    saveHudSettings(apiMatchId, {
      homeCameraUrl,
      awayCameraUrl,
      theme: hudTheme,
    });

    setSavedMessage("Изменения и настройки HUD сохранены для демо-версии");

    window.setTimeout(() => {
      setSavedMessage("");
    }, 2500);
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
        <div>
          <h3>Настройки Dota HUD</h3>
          <p>
            Для MVP вебки подключаются через внешнюю ссылку. Это может быть
            OBS/WebRTC/browser-source URL или mock video.
          </p>
        </div>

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