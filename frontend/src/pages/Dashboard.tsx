import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  createTournamentRequest,
  deleteTournamentRequest,
  getTournamentsRequest,
  type BackendTournament,
} from "../api/client";
import { useAuth } from "../context/AuthContext";
import "./Dashboard.css";

type TournamentFormState = {
  title: string;
  sport: string;
  season: string;
  stage: string;
  status: "draft" | "active" | "completed";
  dateRange: string;
  teamsText: string;
};

type TournamentStatusFilter = "all" | "draft" | "active";

const DEFAULT_FORM_STATE: TournamentFormState = {
  title: "",
  sport: "football",
  season: "Season 2025/2026",
  stage: "Draft",
  status: "draft",
  dateRange: "",
  teamsText: "",
};

function getStatusLabel(status: string) {
  if (status === "active") return "Active";
  if (status === "completed") return "Completed";
  if (status === "live") return "Live";
  if (status === "upcoming") return "Upcoming";
  if (status === "finished") return "Finished";
  return "Draft";
}

function getTournamentAccent(index: number) {
  const accents = ["cyan", "orange", "green"] as const;
  return accents[index % accents.length];
}

function parseTeamNames(teamsText: string) {
  return teamsText
    .split("\n")
    .map((teamName) => teamName.trim())
    .filter(Boolean);
}

function Dashboard() {
  const { username, logout } = useAuth();

  const [tournaments, setTournaments] = useState<BackendTournament[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<TournamentStatusFilter>("all");

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formState, setFormState] =
    useState<TournamentFormState>(DEFAULT_FORM_STATE);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingTournamentId, setDeletingTournamentId] = useState<
    string | null
  >(null);

  const teamNames = useMemo(
    () => parseTeamNames(formState.teamsText),
    [formState.teamsText]
  );

  const visibleTournaments = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return tournaments.filter((tournament) => {
      const matchesStatus =
        statusFilter === "all" || tournament.status === statusFilter;
      const matchesSearch =
        !normalizedQuery ||
        [tournament.title, tournament.sport, tournament.season, tournament.stage]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);

      return matchesStatus && matchesSearch;
    });
  }, [searchQuery, statusFilter, tournaments]);

  async function loadTournaments() {
    try {
      setIsLoading(true);

      const data = await getTournamentsRequest();

      setTournaments(data);
      setLoadError("");
    } catch {
      setLoadError("Не удалось загрузить турниры с backend");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      loadTournaments();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, []);

  async function handleCreateTournament(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!formState.title.trim()) {
      setFormError("Введите название турнира");
      return;
    }

    if (teamNames.length < 2) {
      setFormError("Добавьте минимум 2 команды. Каждая команда - с новой строки");
      return;
    }

    if (teamNames.length > 8) {
      setFormError("Пока MVP поддерживает максимум 8 команд");
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError("");

      const createdTournament = await createTournamentRequest({
        title: formState.title.trim(),
        sport: formState.sport.trim() || "football",
        season: formState.season.trim() || "Season 2025/2026",
        stage: formState.stage.trim() || "Draft",
        status: formState.status,
        date_range: formState.dateRange.trim(),
        team_names: teamNames,
      });

      setTournaments((currentTournaments) => [
        ...currentTournaments,
        createdTournament,
      ]);

      setFormState(DEFAULT_FORM_STATE);
      setIsCreateModalOpen(false);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Не удалось создать турнир"
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteTournament(tournament: BackendTournament) {
    const confirmed = window.confirm(
      `Удалить турнир "${tournament.title}"? Это удалит его команды, матчи и сетку.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingTournamentId(tournament.id);

      await deleteTournamentRequest(tournament.id);

      setTournaments((currentTournaments) =>
        currentTournaments.filter((item) => item.id !== tournament.id)
      );
    } catch {
      alert("Не удалось удалить турнир");
    } finally {
      setDeletingTournamentId(null);
    }
  }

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
            <input
              placeholder="Найти турнир"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </div>

          <div className="dashboard-filters">
            <button
              type="button"
              className={`filter-button ${statusFilter === "all" ? "active" : ""}`}
              onClick={() => setStatusFilter("all")}
            >
              Все
            </button>

            <button
              type="button"
              className={`filter-button ${statusFilter === "draft" ? "active" : ""}`}
              onClick={() => setStatusFilter("draft")}
            >
              Draft
            </button>

            <button
              type="button"
              className={`filter-button ${statusFilter === "active" ? "active" : ""}`}
              onClick={() => setStatusFilter("active")}
            >
              Active
            </button>

            <button
              type="button"
              className="create-button"
              onClick={() => setIsCreateModalOpen(true)}
            >
              + Создать турнир
            </button>
          </div>
        </section>

        {isLoading && <p className="dashboard-state">Загружаем турниры...</p>}

        {!isLoading && loadError && (
          <p className="dashboard-state dashboard-state-error">{loadError}</p>
        )}

        {!isLoading && !loadError && visibleTournaments.length === 0 && (
          <section className="dashboard-empty-state">
            <h2>Турниров пока нет</h2>
            <p>
              Создайте первый турнир, добавьте команды, а матчи можно будет
              создать вручную на странице турнира.
            </p>

            <button
              type="button"
              className="create-button"
              onClick={() => setIsCreateModalOpen(true)}
            >
              + Создать турнир
            </button>
          </section>
        )}

        {!isLoading && !loadError && visibleTournaments.length > 0 && (
          <section className="tournament-grid">
            {visibleTournaments.map((tournament, index) => (
              <article
                key={tournament.id}
                className={`tournament-card tournament-card-${getTournamentAccent(
                  index
                )}`}
              >
                <div className="tournament-card-header">
                  <div>
                    <p className="tournament-sport">{tournament.sport}</p>
                    <h2>{tournament.title}</h2>
                  </div>

                  <span className={`status-badge status-${tournament.status}`}>
                    {getStatusLabel(tournament.status)}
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
                    <strong>{tournament.date_range || "Не указаны"}</strong>
                  </div>
                </div>

                <div className="tournament-stats">
                  <div>
                    <strong>{tournament.teams_count}</strong>
                    <span>команд</span>
                  </div>

                  <div>
                    <strong>{tournament.matches_count}</strong>
                    <span>матчей</span>
                  </div>
                </div>

                <div className="tournament-actions">
                  <Link
                    to={`/tournaments/${tournament.id}/matches`}
                    className="primary-link"
                  >
                    Открыть матчи
                  </Link>


                  <button
                    type="button"
                    className="danger-link"
                    onClick={() => handleDeleteTournament(tournament)}
                    disabled={deletingTournamentId === tournament.id}
                  >
                    {deletingTournamentId === tournament.id
                      ? "Удаляем..."
                      : "Удалить"}
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </section>

      {isCreateModalOpen && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="create-tournament-modal"
            aria-label="Создание турнира"
          >
            <div className="modal-header">
              <div>
                <p className="dashboard-kicker">New tournament</p>
                <h2>Создать турнир</h2>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={() => setIsCreateModalOpen(false)}
              >
                ×
              </button>
            </div>

            <form
              className="create-tournament-form"
              onSubmit={handleCreateTournament}
            >
              <label>
                Название турнира
                <input
                  value={formState.title}
                  onChange={(event) =>
                    setFormState((currentState) => ({
                      ...currentState,
                      title: event.target.value,
                    }))
                  }
                  placeholder="Например, Winter Football Cup"
                />
              </label>

              <div className="form-row">
                <label>
                  Вид спорта
                  <input
                    value={formState.sport}
                    onChange={(event) =>
                      setFormState((currentState) => ({
                        ...currentState,
                        sport: event.target.value,
                      }))
                    }
                    placeholder="football"
                  />
                </label>

                <label>
                  Статус
                  <select
                    value={formState.status}
                    onChange={(event) =>
                      setFormState((currentState) => ({
                        ...currentState,
                        status: event.target
                          .value as TournamentFormState["status"],
                      }))
                    }
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>
              </div>

              <div className="form-row">
                <label>
                  Сезон
                  <input
                    value={formState.season}
                    onChange={(event) =>
                      setFormState((currentState) => ({
                        ...currentState,
                        season: event.target.value,
                      }))
                    }
                  />
                </label>

                <label>
                  Стадия
                  <input
                    value={formState.stage}
                    onChange={(event) =>
                      setFormState((currentState) => ({
                        ...currentState,
                        stage: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              <label>
                Даты турнира
                <input
                  value={formState.dateRange}
                  onChange={(event) =>
                    setFormState((currentState) => ({
                      ...currentState,
                      dateRange: event.target.value,
                    }))
                  }
                  placeholder="Например, 12 июня - 20 июня"
                />
              </label>

              <label>
                Команды турнира
                <textarea
                  value={formState.teamsText}
                  onChange={(event) =>
                    setFormState((currentState) => ({
                      ...currentState,
                      teamsText: event.target.value,
                    }))
                  }
                  rows={8}
                  placeholder={
                    "Innopolis Falcons\nKFU Wolves\nIT Tigers\nKazan Lions"
                  }
                />
              </label>

              <p className="team-counter">
                Команд: {teamNames.length}. MVP поддерживает от 2 до 8 команд.
              </p>

              {formError && <p className="form-error">{formError}</p>}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-modal-button"
                  onClick={() => setIsCreateModalOpen(false)}
                >
                  Отмена
                </button>

                <button
                  type="submit"
                  className="create-button"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Создаём..." : "Создать турнир"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default Dashboard;
