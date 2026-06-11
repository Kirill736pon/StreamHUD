import { Link, useParams } from "react-router-dom";
import { matches, tournaments } from "../data/mockData";
import "./MatchList.css";

function getStatusLabel(status: string) {
  if (status === "Live") {
    return "В эфире";
  }

  if (status === "Scheduled") {
    return "Запланирован";
  }

  return "Завершён";
}

function MatchList() {
  const { tournamentId } = useParams();

  const tournament =
    tournaments.find((item) => item.id === tournamentId) || tournaments[0];

  const tournamentMatches = matches.filter(
    (match) => match.tournamentId === tournament.id
  );

  const leftMatches = tournamentMatches.filter(
    (match) => match.column === "left"
  );

  const rightMatches = tournamentMatches.filter(
    (match) => match.column === "right"
  );

  return (
    <main className="match-list-page">
      <section className="match-list-shell">
        <header className="match-list-header">
          <div>
            <p className="match-list-kicker">StreamHUD Admin</p>
            <h1>Матчи турнира</h1>
            <p className="match-list-subtitle">
              {tournament.title} / {tournament.stage} / {tournament.season}
            </p>
          </div>

          <Link to="/" className="match-list-back">
            ← Назад к турнирам
          </Link>
        </header>

        <section className="match-list-content">
          <div className="match-column match-column-cyan">
            <div className="match-column-title">
              <span>📅</span>
              <h2>Ближайшие матчи</h2>
            </div>

            <div className="match-cards">
              {leftMatches.map((match) => (
                <article key={match.id} className="match-card match-card-cyan">
                  <div className="match-card-left">
                    <p className="match-stage">{match.stage}</p>

                    <div className="match-teams">
                      <strong>{match.teamA}</strong>
                      <span>vs</span>
                      <strong>{match.teamB}</strong>
                    </div>
                  </div>

                  <div className="match-card-right">
                    <span className={`match-status status-${match.status.toLowerCase()}`}>
                      {getStatusLabel(match.status)}
                    </span>

                    <div className="match-date">
                      <span>{match.date}</span>
                      <strong>{match.time}</strong>
                    </div>

                    <Link to={`/match-control/${match.id}`} className="match-action orange">
                      Управлять
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="match-column match-column-orange">
            <div className="match-column-title">
              <span>✅</span>
              <h2>Следующие этапы</h2>
            </div>

            <div className="match-cards">
              {rightMatches.map((match) => (
                <article key={match.id} className="match-card match-card-orange">
                  <div className="match-card-left">
                    <p className="match-stage">{match.stage}</p>

                    <div className="match-teams">
                      <strong>{match.teamA}</strong>
                      <span>vs</span>
                      <strong>{match.teamB}</strong>
                    </div>
                  </div>

                  <div className="match-card-right">
                    <span className={`match-status status-${match.status.toLowerCase()}`}>
                      {getStatusLabel(match.status)}
                    </span>

                    <div className="match-date">
                      <span>{match.date}</span>
                      <strong>{match.time}</strong>
                    </div>

                    <Link to={`/match-control/${match.id}`} className="match-action orange">
                      Управлять
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <nav className="match-bottom-navigation">
          <Link to="/" className="match-bottom-item">
            Турниры
          </Link>
          <span className="match-bottom-item active">Матчи</span>
          <span className="match-bottom-item">Игроки</span>
          <Link to="/overlay-preview" className="match-bottom-item">
            Оверлей
          </Link>
          <span className="match-bottom-item">Настройки</span>
        </nav>
      </section>
    </main>
  );
}

export default MatchList;