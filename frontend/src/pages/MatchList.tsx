import { Link, useNavigate, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  getTournamentBracketRequest,
  type BracketMatch,
  type TournamentBracketData,
} from "../api/client";
import TournamentBracket from "../components/TournamentBracket";
import "./MatchList.css";

function getStatusLabel(status: string) {
  if (status === "live") return "В эфире";
  if (status === "finished") return "Завершён";
  if (status === "paused") return "Пауза";
  return "Запланирован";
}

function getRoundLabel(roundName: string) {
  const normalizedRoundName = roundName.toLowerCase();

  if (normalizedRoundName.includes("quarter")) return "Четвертьфинал";
  if (normalizedRoundName.includes("semi")) return "Полуфинал";
  if (normalizedRoundName.includes("final")) return "Финал";

  return roundName;
}

function formatDate(value?: string | null) {
  if (!value) return "Дата";

  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
  }).format(new Date(value));
}

function formatTime(value?: string | null) {
  if (!value) return "-";

  return new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function MatchCard({ match }: { match: BracketMatch }) {
  return (
    <article className="match-card match-card-cyan">
      <div className="match-card-left">
        <p className="match-stage">{getRoundLabel(match.round_name)}</p>

        <div className="match-teams">
          <strong>{match.home_team}</strong>
          <span>против</span>
          <strong>{match.away_team}</strong>
        </div>
      </div>

      <div className="match-card-right">
        <span className={`match-status status-${match.status}`}>
          {getStatusLabel(match.status)}
        </span>

        <div className="match-date">
          <span>{formatDate(match.start_time)}</span>
          <strong>{formatTime(match.start_time)}</strong>
        </div>

        <div className="match-actions">
          <Link to={`/overlay-preview/${match.id}`} className="match-action">
            Оверлей
          </Link>

          <Link to={`/match-control/${match.id}`} className="match-action orange">
            Настройка
          </Link>
        </div>
      </div>
    </article>
  );
}

function MatchList() {
  const { tournamentId } = useParams();
  const navigate = useNavigate();

  const [bracketData, setBracketData] =
    useState<TournamentBracketData | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(tournamentId));
  const [bracketError, setBracketError] = useState("");

  useEffect(() => {
    if (!tournamentId) {
      return;
    }

    let isCancelled = false;

    async function loadBracket() {
      try {
        setIsLoading(true);

        const data = await getTournamentBracketRequest(tournamentId as string);

        if (!isCancelled) {
          setBracketData(data);
          setBracketError("");
        }
      } catch {
        if (!isCancelled) {
          setBracketData(null);
          setBracketError("Турнирная сетка пока недоступна");
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadBracket();

    return () => {
      isCancelled = true;
    };
  }, [tournamentId]);

  const allMatches = useMemo(
    () => bracketData?.rounds.flatMap((round) => round.matches) ?? [],
    [bracketData]
  );
  const viewBracketError = tournamentId ? bracketError : "Не указан tournamentId";
  const viewIsLoading = Boolean(tournamentId) && isLoading;
  const visibleBracketData = tournamentId ? bracketData : null;

  const leftMatches = allMatches.filter((match) => match.round_index === 1);
  const rightMatches = allMatches.filter((match) => match.round_index > 1);

  return (
    <main className="match-list-page">
      <section className="match-list-shell">
        <header className="match-list-header">
          <div>
            <p className="match-list-kicker">Админ-панель StreamHUD</p>
            <h1>Матчи турнира</h1>
            <p className="match-list-subtitle">
              {visibleBracketData
                ? `${visibleBracketData.tournament_title} / ${visibleBracketData.teams.length} команд`
                : "Загрузка турнира..."}
            </p>
          </div>

          <button
            type="button"
            className="match-list-back"
            onClick={() => navigate("/")}
          >
            ← Назад к турнирам
          </button>
        </header>

        {viewIsLoading && (
          <section className="bracket-empty-state">Загружаем матчи...</section>
        )}

        {!viewIsLoading && viewBracketError && (
          <section className="bracket-empty-state">
            <p>{viewBracketError}</p>
          </section>
        )}

        {!viewIsLoading && visibleBracketData && (
          <>
            <section className="match-list-content">
              <div className="match-column match-column-cyan">
                <div className="match-column-title">
                  <h2>Первый раунд</h2>
                </div>

                <div className="match-cards">
                  {leftMatches.map((match) => (
                    <MatchCard key={match.id} match={match} />
                  ))}
                </div>
              </div>

              <div className="match-column match-column-orange">
                <div className="match-column-title">
                  <h2>Следующие этапы</h2>
                </div>

                <div className="match-cards">
                  {rightMatches.map((match) => (
                    <MatchCard key={match.id} match={match} />
                  ))}
                </div>
              </div>
            </section>

            <TournamentBracket data={visibleBracketData} />
          </>
        )}
      </section>
    </main>
  );
}

export default MatchList;
