import { Link, useParams } from "react-router-dom";
import { useMemo, useState } from "react";
import { matches, tournaments } from "../data/mockData";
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
function MatchControl() {
  const { matchId } = useParams();

  const match = matches.find((item) => item.id === matchId) || matches[0];

  const tournament =
    tournaments.find((item) => item.id === match.tournamentId) || tournaments[0];

  const [scoreA, setScoreA] = useState(match.scoreA ?? 0);
  const [scoreB, setScoreB] = useState(match.scoreB ?? 0);

  const [teamAPlayers, setTeamAPlayers] = useState<Player[]>(
    createPlayers("team-a")
  );

  const [teamBPlayers, setTeamBPlayers] = useState<Player[]>(
    createPlayers("team-b")
  );

  const [savedMessage, setSavedMessage] = useState("");

  const score = useMemo(() => {
    return `[${scoreA} : ${scoreB}]`;
  }, [scoreA, scoreB]);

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
          <p>
            {tournament.title} / {match.stage}
          </p>
        </div>

        <Link
          to={`/tournaments/${match.tournamentId}/matches`}
          className="match-control-back"
        >
          ← Назад к матчам
        </Link>
      </header>

      <section className="score-board">
        <div className="score-team score-team-a">
          <h2>{match.teamA}</h2>

          <div className="score-actions">
            <button type="button" onClick={() => setScoreA((value) => value + 1)}>
              +1
            </button>

            <button
              type="button"
              onClick={() => setScoreA((value) => Math.max(0, value - 1))}
            >
              -1
            </button>
          </div>
        </div>

        <div className="main-score">{score}</div>

        <div className="score-team score-team-b">
          <h2>{match.teamB}</h2>

          <div className="score-actions">
            <button type="button" onClick={() => setScoreB((value) => value + 1)}>
              +1
            </button>

            <button
              type="button"
              onClick={() => setScoreB((value) => Math.max(0, value - 1))}
            >
              -1
            </button>
          </div>
        </div>
      </section>

      <section className="teams-grid">
        <article className="team-panel team-panel-a">
          <div className="team-panel-title">
            <h3>Команда A - Состав</h3>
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
                <Link to={`/players/${player.profileId}`} className="player-profile-link">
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
              </label>
            ))}
          </div>
        </article>
      </section>

      <section className="match-control-footer">
        <button type="button" className="save-button" onClick={handleSave}>
          💾 Сохранить изменения
        </button>

        <Link to="/overlay-preview" className="overlay-link">
          Открыть оверлей
        </Link>
      </section>

      {savedMessage && <p className="saved-message">{savedMessage}</p>}

      <p className="style-label">Ice & Fire Style | v1.0</p>
    </main>
  );
}

export default MatchControl;