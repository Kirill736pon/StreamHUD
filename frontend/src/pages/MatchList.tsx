import { Link, useNavigate, useParams } from "react-router-dom";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  assignMatchToBracketRequest,
  createMatchRequest,
  generateDemoBracketRequest,
  getTournamentBracketRequest,
  getTournamentMatchesRequest,
  getTournamentRequest,
  getTournamentTeamsRequest,
  type BackendMatch,
  type BackendTeam,
  type BackendTournament,
  type TournamentBracketData,
} from "../api/client";
import { useWebSocket } from "../context/WebSocketContext";
import TournamentBracket from "../components/TournamentBracket";
import "./MatchList.css";

type MatchFormState = {
  homeTeam: string;
  awayTeam: string;
  roundName: string;
  startTime: string;
  matchFormat: "BO1" | "BO3";
};

type BracketSlotContext = {
  slotKey: string;
  label: string;
  roundName: string;
  roundIndex: number;
  bracketOrder: number;
};

type TournamentWsMessage = {
  channel?: string;
  data: unknown;
};

const DEFAULT_MATCH_FORM: MatchFormState = {
  homeTeam: "",
  awayTeam: "",
  roundName: "",
  startTime: "",
  matchFormat: "BO1",
};

function getStatusLabel(status: string) {
  if (status === "live") return "В эфире";
  if (status === "finished") return "Завершён";
  if (status === "paused") return "Пауза";
  return "Запланирован";
}

function getRoundLabel(roundName?: string | null) {
  if (!roundName) return "Custom match";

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

function getRoundIndex(match: BackendMatch) {
  return match.round_index ?? 1;
}

function getBracketOrder(match: BackendMatch) {
  return match.bracket_order ?? 1;
}

function isPlaceholderTeam(teamName?: string | null) {
  if (!teamName) return true;

  const normalizedTeamName = teamName.trim().toLowerCase();

  return normalizedTeamName === "tbd" || normalizedTeamName.startsWith("winner ");
}

function isPlaceholderMatch(match: BackendMatch) {
  return isPlaceholderTeam(match.home_team) || isPlaceholderTeam(match.away_team);
}

function upsertMatch(matches: BackendMatch[], updatedMatch: BackendMatch) {
  const exists = matches.some((match) => match.id === updatedMatch.id);

  if (!exists) {
    return [...matches, updatedMatch];
  }

  return matches.map((match) =>
    match.id === updatedMatch.id ? updatedMatch : match
  );
}

function MatchCard({ match }: { match: BackendMatch }) {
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
          <Link to={`/match-control/${match.id}`} className="match-action orange">
            Управлять
          </Link>

          <Link to={`/overlay-preview/${match.id}`} className="match-action">
            Оверлей
          </Link>
        </div>
      </div>
    </article>
  );
}

async function loadTournamentMatchData(activeTournamentId: string) {
  const [loadedTournament, loadedTeams, loadedMatches, loadedBracket] =
    await Promise.all([
      getTournamentRequest(activeTournamentId),
      getTournamentTeamsRequest(activeTournamentId),
      getTournamentMatchesRequest(activeTournamentId),
      getTournamentBracketRequest(activeTournamentId),
    ]);

  return {
    loadedTournament,
    loadedTeams,
    loadedMatches,
    loadedBracket,
  };
}

function MatchList() {
  const { tournamentId } = useParams();
  const navigate = useNavigate();
  const { subscribe, unsubscribe, addListener, removeListener, isConnected } =
    useWebSocket();

  const [tournament, setTournament] = useState<BackendTournament | null>(null);
  const [teams, setTeams] = useState<BackendTeam[]>([]);
  const [matches, setMatches] = useState<BackendMatch[]>([]);
  const [bracketData, setBracketData] =
    useState<TournamentBracketData | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(tournamentId));
  const [pageError, setPageError] = useState("");
  const [wsStatus, setWsStatus] = useState("");

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [slotContext, setSlotContext] = useState<BracketSlotContext | null>(null);
  const [matchForm, setMatchForm] = useState<MatchFormState>(DEFAULT_MATCH_FORM);
  const [selectedBracketMatchId, setSelectedBracketMatchId] = useState("");
  const [matchFormError, setMatchFormError] = useState("");
  const [isCreatingMatch, setIsCreatingMatch] = useState(false);
  const [isGeneratingDemo, setIsGeneratingDemo] = useState(false);

  const applyTournamentMatchData = useCallback(
    (data: Awaited<ReturnType<typeof loadTournamentMatchData>>) => {
      const { loadedTournament, loadedTeams, loadedMatches, loadedBracket } =
        data;
      setTournament(loadedTournament);
      setTeams(loadedTeams);
      setMatches(loadedMatches);
      setBracketData(loadedBracket);
    },
    []
  );

  const reloadPageData = useCallback(async () => {
    if (!tournamentId) {
      return;
    }

    const data = await loadTournamentMatchData(tournamentId);
    applyTournamentMatchData(data);
  }, [applyTournamentMatchData, tournamentId]);

  useEffect(() => {
    if (!tournamentId) {
      return;
    }

    let isCancelled = false;

    async function loadPageData() {
      try {
        setIsLoading(true);
        const data = await loadTournamentMatchData(tournamentId as string);

        if (!isCancelled) {
          applyTournamentMatchData(data);
          setPageError("");
        }
      } catch {
        if (!isCancelled) {
          setPageError("Не удалось загрузить матчи турнира");
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadPageData();

    return () => {
      isCancelled = true;
    };
  }, [applyTournamentMatchData, tournamentId]);

  // WebSocket: subscribe to tournament channel for real-time updates
  useEffect(() => {
    if (!tournamentId) {
      return;
    }

    const channel = `tournament:${tournamentId}`;

    subscribe(channel);

    setWsStatus(isConnected ? "WS connected" : "WS reconnecting...");

    const isCurrentTournamentMessage = (msg: TournamentWsMessage) =>
      !msg.channel || msg.channel === channel;

    const refreshTournamentData = () => {
      void reloadPageData()
        .then(() => setPageError(""))
        .catch(() => setPageError("Не удалось обновить данные турнира"));
    };

    const handleMatchCreated = (msg: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(msg)) {
        return;
      }

      const newMatch = msg.data as BackendMatch;
      setMatches((current) => upsertMatch(current, newMatch));
      refreshTournamentData();
    };

    const handleMatchUpdated = (msg: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(msg)) {
        return;
      }

      const updatedMatch = msg.data as BackendMatch;
      setMatches((current) => upsertMatch(current, updatedMatch));
      refreshTournamentData();
    };

    const handleMatchDeleted = (msg: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(msg)) {
        return;
      }

      const deletedId = (msg.data as { id?: string }).id;
      if (!deletedId) {
        return;
      }

      setMatches((current) => current.filter((m) => m.id !== deletedId));
      refreshTournamentData();
    };

    const handleScoreUpdated = (msg: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(msg)) {
        return;
      }

      const updatedMatch = msg.data as BackendMatch;
      setMatches((current) => upsertMatch(current, updatedMatch));
      refreshTournamentData();
    };

    const handleBracketUpdated = (msg: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(msg)) {
        return;
      }

      setBracketData(msg.data as TournamentBracketData);
      refreshTournamentData();
    };

    addListener("match_created", handleMatchCreated);
    addListener("match_updated", handleMatchUpdated);
    addListener("match_deleted", handleMatchDeleted);
    addListener("score_updated", handleScoreUpdated);
    addListener("timer_updated", handleScoreUpdated);
    addListener("bracket_updated", handleBracketUpdated);

    return () => {
      unsubscribe(channel);
      removeListener("match_created", handleMatchCreated);
      removeListener("match_updated", handleMatchUpdated);
      removeListener("match_deleted", handleMatchDeleted);
      removeListener("score_updated", handleScoreUpdated);
      removeListener("timer_updated", handleScoreUpdated);
      removeListener("bracket_updated", handleBracketUpdated);
    };
  }, [
    tournamentId,
    subscribe,
    unsubscribe,
    addListener,
    removeListener,
    isConnected,
    reloadPageData,
  ]);

  const sortedMatches = useMemo(() => {
    return [...matches]
      .filter((match) => !isPlaceholderMatch(match))
      .sort((firstMatch, secondMatch) => {
        const roundDiff = getRoundIndex(firstMatch) - getRoundIndex(secondMatch);

        if (roundDiff !== 0) {
          return roundDiff;
        }

        return getBracketOrder(firstMatch) - getBracketOrder(secondMatch);
      });
  }, [matches]);

  const firstRoundMatches = sortedMatches.filter(
    (match) => getRoundIndex(match) === 1
  );
  const nextRoundMatches = sortedMatches.filter(
    (match) => getRoundIndex(match) > 1
  );
  const assignableMatches = sortedMatches.filter((match) => !match.bracket_id);

  const handleOpenCreateModal = (slot?: BracketSlotContext) => {
    setSlotContext(slot ?? null);
    setMatchForm({
      ...DEFAULT_MATCH_FORM,
      homeTeam: teams[0]?.name ?? "",
      awayTeam: teams[1]?.name ?? "",
      roundName: slot?.roundName ?? "",
    });
    setSelectedBracketMatchId(assignableMatches[0]?.id ?? "");
    setMatchFormError("");
    setIsCreateModalOpen(true);
  };

  const handleCloseCreateModal = () => {
    setIsCreateModalOpen(false);
    setSlotContext(null);
    setMatchForm(DEFAULT_MATCH_FORM);
    setSelectedBracketMatchId("");
    setMatchFormError("");
  };

  const handleCreateMatch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!tournamentId || !tournament) {
      setMatchFormError("Турнир не найден");
      return;
    }

    const homeTeam = matchForm.homeTeam.trim();
    const awayTeam = matchForm.awayTeam.trim();

    if (slotContext && !selectedBracketMatchId) {
      setMatchFormError("Сначала создайте матч, затем выберите его для сетки");
      return;
    }

    if (!slotContext && (!homeTeam || !awayTeam)) {
      setMatchFormError("Выберите или введите две команды");
      return;
    }

    if (!slotContext && homeTeam.toLowerCase() === awayTeam.toLowerCase()) {
      setMatchFormError("Home/Radiant и Away/Dire не должны совпадать");
      return;
    }

    const baseRoundName = matchForm.roundName.trim() || "Custom match";
    const roundName = `${baseRoundName} · ${matchForm.matchFormat}`;

    try {
      setIsCreatingMatch(true);
      setMatchFormError("");

      if (slotContext) {
        await assignMatchToBracketRequest(
          tournamentId,
          selectedBracketMatchId,
          slotContext.slotKey
        );
      } else {
        await createMatchRequest({
          tournament_id: tournamentId,
          home_team: homeTeam,
          away_team: awayTeam,
          round_name: roundName,
          start_time: matchForm.startTime || null,
          sport: tournament.sport,
          match_format: matchForm.matchFormat,
        });
      }

      await reloadPageData();
      handleCloseCreateModal();
    } catch (error) {
      setMatchFormError(
        error instanceof Error ? error.message : "Не удалось сохранить матч"
      );
    } finally {
      setIsCreatingMatch(false);
    }
  };

  const handleGenerateDemoBracket = async () => {
    if (!tournamentId) {
      return;
    }

    const confirmed = window.confirm(
      "Сгенерировать демо-сетку по seed команд? Текущие пустые слоты первого раунда будут заполнены."
    );

    if (!confirmed) {
      return;
    }

    try {
      setIsGeneratingDemo(true);
      await generateDemoBracketRequest(tournamentId);
      await reloadPageData();
      setPageError("");
    } catch {
      setPageError("Не удалось сгенерировать demo bracket");
    } finally {
      setIsGeneratingDemo(false);
    }
  };

  const viewError = tournamentId ? pageError : "Не указан tournamentId";
  const hasMatches = sortedMatches.length > 0;

  return (
    <main className="match-list-page">
      <section className="match-list-shell">
        <header className="match-list-header">
          <div>
            <p className="match-list-kicker">Админ-панель StreamHUD</p>
            <h1>Матчи турнира</h1>
            <p className="match-list-subtitle">
              {tournament
                ? `${tournament.title} / ${teams.length} команд`
                : "Загрузка турнира..."}
              {wsStatus && (
                <span className="ws-status" title="Real-time connection status">
                  {isConnected ? " ● Live" : " ○ Reconnecting"}
                </span>
              )}
            </p>
          </div>

          <div className="match-list-header-actions">
            <button
              type="button"
              className="match-list-create"
              onClick={() => handleOpenCreateModal()}
              disabled={!tournament || teams.length < 2}
            >
              + Создать матч
            </button>

            <button
              type="button"
              className="match-list-demo"
              onClick={handleGenerateDemoBracket}
              disabled={!tournament || isGeneratingDemo}
            >
              {isGeneratingDemo ? "Генерируем..." : "Generate demo bracket"}
            </button>

            <button
              type="button"
              className="match-list-back"
              onClick={() => navigate("/")}
            >
              ← Назад к турнирам
            </button>
          </div>
        </header>

        {isLoading && (
          <section className="bracket-empty-state">Загружаем матчи...</section>
        )}

        {!isLoading && viewError && (
          <section className="bracket-empty-state">
            <p>{viewError}</p>
          </section>
        )}

        {!isLoading && !viewError && !hasMatches && (
          <section className="match-empty-state">
            <h2>Матчи пока не назначены</h2>
            <p>
              Сетка уже готова снизу. Нажмите + Добавить матч в нужном слоте
              сетки или создайте отдельный матч вручную.
            </p>

            <div className="match-empty-actions">
              <button
                type="button"
                className="match-list-create"
                onClick={() => handleOpenCreateModal()}
                disabled={!tournament || teams.length < 2}
              >
                + Создать матч
              </button>

              <button
                type="button"
                className="match-list-demo"
                onClick={handleGenerateDemoBracket}
                disabled={!tournament || isGeneratingDemo}
              >
                Generate demo bracket
              </button>
            </div>
          </section>
        )}

        {!isLoading && !viewError && hasMatches && (
          <section className="match-list-content">
            <div className="match-column match-column-cyan">
              <div className="match-column-title">
                <h2>Матчи</h2>
              </div>

              <div className="match-cards">
                {firstRoundMatches.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            </div>

            <div className="match-column match-column-orange">
              <div className="match-column-title">
                <h2>Следующие этапы</h2>
              </div>

              <div className="match-cards">
                {nextRoundMatches.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            </div>
          </section>
        )}

        {!isLoading && !viewError && bracketData && (
          <TournamentBracket
            data={bracketData}
            onAssignSlot={(slot) => handleOpenCreateModal(slot)}
          />
        )}
      </section>

      {isCreateModalOpen && (
        <div className="match-modal-backdrop" role="presentation">
          <section className="match-create-modal" aria-label="Создание матча">
            <div className="match-modal-header">
              <div>
                <p className="match-list-kicker">
                  {slotContext ? `Bracket slot / ${slotContext.label}` : "New match"}
                </p>
                <h2>{slotContext ? "Добавить матч в сетку" : "Создать матч"}</h2>
              </div>

              <button
                type="button"
                className="match-modal-close"
                onClick={handleCloseCreateModal}
              >
                x
              </button>
            </div>

            <form className="match-create-form" onSubmit={handleCreateMatch}>
              {slotContext ? (
                <>
                  <label>
                    Существующий матч
                    <select
                      value={selectedBracketMatchId}
                      onChange={(event) =>
                        setSelectedBracketMatchId(event.target.value)
                      }
                    >
                      {assignableMatches.length === 0 && (
                        <option value="">Нет доступных матчей</option>
                      )}

                      {assignableMatches.map((match) => (
                        <option key={match.id} value={match.id}>
                          {match.home_team} vs {match.away_team} /{" "}
                          {getRoundLabel(match.round_name)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <p className="match-form-help">
                    В слот {slotContext.label} можно отправить только матч,
                    который уже создан кнопкой + Создать матч и еще не находится
                    в сетке.
                  </p>
                </>
              ) : (
                <>
                  <div className="match-form-row">
                    <label>
                      Home/Radiant team
                      <input
                        list="match-team-options"
                        value={matchForm.homeTeam}
                        onChange={(event) =>
                          setMatchForm((currentForm) => ({
                            ...currentForm,
                            homeTeam: event.target.value,
                          }))
                        }
                        placeholder="Innopolis Falcons"
                      />
                    </label>

                    <label>
                      Away/Dire team
                      <input
                        list="match-team-options"
                        value={matchForm.awayTeam}
                        onChange={(event) =>
                          setMatchForm((currentForm) => ({
                            ...currentForm,
                            awayTeam: event.target.value,
                          }))
                        }
                        placeholder="KFU Wolves"
                      />
                    </label>
                  </div>

                  <datalist id="match-team-options">
                    {teams.map((team) => (
                      <option key={team.id} value={team.name} />
                    ))}
                  </datalist>

                  <div className="match-form-row">
                    <label>
                      Round name
                      <input
                        value={matchForm.roundName}
                        onChange={(event) =>
                          setMatchForm((currentForm) => ({
                            ...currentForm,
                            roundName: event.target.value,
                          }))
                        }
                        placeholder="Custom match"
                      />
                    </label>

                    <label>
                      Start time
                      <input
                        type="datetime-local"
                        value={matchForm.startTime}
                        onChange={(event) =>
                          setMatchForm((currentForm) => ({
                            ...currentForm,
                            startTime: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>

                  <label>
                    Match format
                    <select
                      value={matchForm.matchFormat}
                      onChange={(event) =>
                        setMatchForm((currentForm) => ({
                          ...currentForm,
                          matchFormat: event.target.value as MatchFormState["matchFormat"],
                        }))
                      }
                    >
                      <option value="BO1">BO1</option>
                      <option value="BO3">BO3</option>
                    </select>
                  </label>
                </>
              )}

              {matchFormError && (
                <p className="match-form-error">{matchFormError}</p>
              )}

              <div className="match-modal-actions">
                <button
                  type="button"
                  className="match-modal-secondary"
                  onClick={handleCloseCreateModal}
                >
                  Отмена
                </button>

                <button
                  type="submit"
                  className="match-list-create"
                  disabled={isCreatingMatch}
                >
                  {isCreatingMatch
                    ? "Сохраняем..."
                    : slotContext
                      ? "Добавить в сетку"
                      : "Создать"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default MatchList;
