import { Link, useParams } from "react-router-dom";
import { playerMatchHistory, playerProfiles } from "../data/mockData";
import "./PlayerProfile.css";

function PlayerProfile() {
  const { playerId } = useParams();

  const player =
    playerProfiles.find((item) => item.id === playerId) || playerProfiles[0];

  const history = playerMatchHistory.filter(
    (item) => item.playerId === player.id
  );

  return (
    <main className="player-profile-page">
      <section className="player-profile-shell">
        <header className="player-profile-header">
          <div>
            <p className="player-profile-kicker">StreamHUD Admin</p>
            <h1>Профиль игрока</h1>
          </div>

          <Link to="/match-control/match-1" className="player-profile-back">
            ← Назад к матчу
          </Link>
        </header>

        <section className="player-hero">
          <div className="player-avatar">{player.avatarLetter}</div>

          <div className="player-main-info">
            <h2>{player.name}</h2>
            <p>
              {player.team} • {player.role}
            </p>
          </div>

          <div className="player-stats">
            <div className="player-stat-card">
              <strong>{player.matches}</strong>
              <span>Матчей</span>
            </div>

            <div className="player-stat-card">
              <strong>{player.wins}</strong>
              <span>Побед</span>
            </div>

            <div className="player-stat-card">
              <strong>{player.winRate}%</strong>
              <span>Винрейт</span>
            </div>
          </div>
        </section>

        <section className="player-history">
          <div className="player-history-title">
            <h2>Список матчей</h2>
          </div>

          <div className="player-history-table">
            <div className="player-history-row player-history-head">
              <span>Матч</span>
              <span>Команды</span>
              <span>Счёт</span>
              <span>Результат</span>
              <span>Дата</span>
              <span>Турнир</span>
            </div>

            {history.map((item) => (
              <div key={item.id} className="player-history-row">
                <span>{item.matchName}</span>
                <span>{item.teams}</span>
                <span>{item.score}</span>
                <span
                  className={
                    item.result === "Победа"
                      ? "history-result win"
                      : "history-result lose"
                  }
                >
                  {item.result}
                </span>
                <span>{item.date}</span>
                <span>{item.tournament}</span>
              </div>
            ))}
          </div>
        </section>

        <nav className="player-bottom-navigation">
          <Link to="/" className="player-bottom-item">
            Турниры
          </Link>
          <Link to="/tournaments/innopolis-cup-2026/matches" className="player-bottom-item">
            Матчи
          </Link>
          <span className="player-bottom-item active">Статистика</span>
          <Link to="/overlay-preview" className="player-bottom-item">
            Оверлеи
          </Link>
          <span className="player-bottom-item">Настройки</span>
        </nav>

        <div className="player-floating-avatar">{player.avatarLetter}</div>
      </section>
    </main>
  );
}

export default PlayerProfile;