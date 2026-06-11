import { Link } from "react-router-dom";
import { tournaments } from "../data/mockData";
import { useAuth } from "../context/AuthContext";
import "./Dashboard.css";

function Dashboard() {
  const { username, logout } = useAuth();

  return (
    <main className="dashboard-page">
      <section className="dashboard-shell">
        <header className="dashboard-header">
          <div>
            <p className="dashboard-kicker">StreamHUD Admin</p>
            <h1>Список турниров</h1>
            <p className="dashboard-subtitle">
              Управляйте турнирами, матчами и трансляционными оверлеями.
            </p>
          </div>

          <div className="dashboard-user">
            <span>Вы вошли как: {username}</span>
            <button type="button" onClick={logout}>
              Выйти
            </button>
          </div>
        </header>

        <section className="dashboard-tools">
          <div className="search-box">
            <span>🔎</span>
            <input placeholder="Найти турнир" />
          </div>

          <div className="dashboard-filters">
            <button type="button" className="filter-button active">
              Все
            </button>
            <button type="button" className="filter-button">
              Live
            </button>
            <button type="button" className="filter-button">
              Upcoming
            </button>
            <button type="button" className="create-button">
              + Создать турнир
            </button>
          </div>
        </section>

        <section className="tournament-grid">
          {tournaments.map((tournament) => (
            <article
              key={tournament.id}
              className={`tournament-card tournament-card-${tournament.accent}`}
            >
              <div className="tournament-card-header">
                <div>
                  <p className="tournament-sport">{tournament.sport}</p>
                  <h2>{tournament.title}</h2>
                </div>

                <span className={`status-badge status-${tournament.status.toLowerCase()}`}>
                  {tournament.status}
                </span>
              </div>

              <div className="tournament-info">
                <div>
                  <span>Сезон</span>
                  <strong>{tournament.season}</strong>
                </div>

                <div>
                  <span>Стадия</span>
                  <strong>{tournament.stage}</strong>
                </div>

                <div>
                  <span>Даты</span>
                  <strong>{tournament.dateRange}</strong>
                </div>
              </div>

              <div className="tournament-stats">
                <div>
                  <strong>{tournament.teamsCount}</strong>
                  <span>команд</span>
                </div>

                <div>
                  <strong>{tournament.matchesCount}</strong>
                  <span>матчей</span>
                </div>
              </div>

              <div className="tournament-actions">
                <Link to={`/tournaments/${tournament.id}/matches`} className="primary-link">
                  Открыть матчи
                </Link>

                <Link to="/overlay-preview" className="secondary-link">
                  Оверлей
                </Link>
              </div>
            </article>
          ))}
        </section>

        <nav className="bottom-navigation">
          <button type="button" className="bottom-navigation-item active">
            Турниры
          </button>
          <button type="button" className="bottom-navigation-item">
            Матчи
          </button>
          <button type="button" className="bottom-navigation-item">
            Игроки
          </button>
          <button type="button" className="bottom-navigation-item">
            Оверлей
          </button>
          <button type="button" className="bottom-navigation-item">
            Настройки
          </button>
        </nav>
      </section>
    </main>
  );
}

export default Dashboard;