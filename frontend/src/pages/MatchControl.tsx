import { Link, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { getGameStateRequest, updateScoreRequest } from "../api/client";
import "./MatchControl.css";

type Player = {
  id: string;
  label: string;
  name: string;
  profileId: string;
};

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

  const apiMatchId = matchId || "";

  const [homeTeam, setHomeTeam] = useState("Команда 1");
  const [awayTeam, setAwayTeam] = useState("Команда 2");
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [tournamentId, setTournamentId] = useState<string | null>(null);
  const [roundName, setRoundName] = useState("Матч");
  const [backendMessage, setBackendMessage] = useState("");

  const [teamAPlayers, setTeamAPlayers] = useState<Player[]>(
    createPlayers("team-a")
  );

  const [teamBPlayers, setTeamBPlayers] = useState<Player[]>(
    createPlayers("team-b")
  );

  const [savedMessage, setSavedMessage] = useState("");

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
    setSavedMessage("Изменения сохранены для демо-версии");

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

      <section className="match-control-footer">
        <button type="button" className="save-button" onClick={handleSave}>
           Сохранить изменения
        </button>

        <Link to={`/overlay-preview/${apiMatchId}`} className="overlay-link">
          Открыть оверлей
        </Link>
      </section>

      {savedMessage && <p className="saved-message">{savedMessage}</p>}
    </main>
  );
}

export default MatchControl;