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
  autoAssignTournamentGroupsRequest,
  createPlayoffFromGroupsRequest,
  createMatchRequest,
  deleteMatchRequest,
  generateDemoBracketRequest,
  getTournamentGroupStandingsRequest,
  getTournamentBracketRequest,
  getTournamentMatchesRequest,
  getTournamentRequest,
  getTournamentTeamsRequest,
  updateTournamentTeamGroupRequest,
  type BackendMatch,
  type BackendTeam,
  type BackendTournament,
  type GroupStandingRow,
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
  stageType: "group" | "playoff";
  groupName: string;
};

type BracketSlotContext = {
  slotKey: string;
  label: string;
  roundName: string;
  roundIndex: number;
  bracketOrder: number;
};

type PlayoffSize = 2 | 4 | 8;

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
  stageType: "group",
  groupName: "A",
};

const GROUP_OPTIONS = ["A", "B", "C", "D"];

const PLAYOFF_SIZE_OPTIONS: { value: PlayoffSize; label: string }[] = [
  { value: 2, label: "Финал / 2 команды" },
  { value: 4, label: "Полуфинал / 4 команды" },
  { value: 8, label: "Четвертьфинал / 8 команд" },
];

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

function getStageLabel(match: BackendMatch) {
  if (match.stage_type === "playoff" || match.bracket_id) return "Playoff";
  if (match.group_name) return `Группа ${match.group_name}`;

  return "Групповой этап";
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

function isGroupStageMatch(match: BackendMatch) {
  return (match.stage_type ?? (match.bracket_id ? "playoff" : "group")) === "group";
}

function isPlayoffMatch(match: BackendMatch) {
  return (match.stage_type === "playoff" || Boolean(match.bracket_id));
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

function MatchCard({
  match,
  onDelete,
  isDeleting,
}: {
  match: BackendMatch;
  onDelete: (match: BackendMatch) => void;
  isDeleting: boolean;
}) {
  const showScore =
    match.status === "live" ||
    match.status === "paused" ||
    match.status === "finished";

  return (
    <article className="match-card match-card-cyan">
      <div className="match-card-left">
        <p className="match-stage">
          {getStageLabel(match)} / {getRoundLabel(match.round_name)}
        </p>

        <div className="match-teams">
          <strong>{match.home_team}</strong>
          <span>против</span>
          <strong>{match.away_team}</strong>
        </div>

        {showScore && (
          <div className="match-score-line">
            {match.home_score} : {match.away_score}
          </div>
        )}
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

          <button
            type="button"
            className="match-action danger"
            onClick={() => onDelete(match)}
            disabled={isDeleting}
          >
            {isDeleting ? "Удаляем..." : "Удалить"}
          </button>
        </div>
      </div>
    </article>
  );
}

async function loadTournamentMatchData(activeTournamentId: string) {
  const [
    loadedTournament,
    loadedTeams,
    loadedMatches,
    loadedBracket,
    loadedGroupStandings,
  ] =
    await Promise.all([
      getTournamentRequest(activeTournamentId),
      getTournamentTeamsRequest(activeTournamentId),
      getTournamentMatchesRequest(activeTournamentId),
      getTournamentBracketRequest(activeTournamentId),
      getTournamentGroupStandingsRequest(activeTournamentId),
    ]);

  return {
    loadedTournament,
    loadedTeams,
    loadedMatches,
    loadedBracket,
    loadedGroupStandings,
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
  const [groupStandings, setGroupStandings] = useState<GroupStandingRow[]>([]);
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
  const [isSavingGroups, setIsSavingGroups] = useState(false);
  const [isGeneratingPlayoff, setIsGeneratingPlayoff] = useState(false);
  const [deletingMatchId, setDeletingMatchId] = useState("");
  const [playoffSize, setPlayoffSize] = useState<PlayoffSize>(4);
  const [qualifiersPerGroup, setQualifiersPerGroup] = useState(2);

  const applyTournamentMatchData = useCallback(
    (data: Awaited<ReturnType<typeof loadTournamentMatchData>>) => {
      const {
        loadedTournament,
        loadedTeams,
        loadedMatches,
        loadedBracket,
        loadedGroupStandings,
      } =
        data;
      setTournament(loadedTournament);
      setTeams(loadedTeams);
      setMatches(loadedMatches);
      setBracketData(loadedBracket);
      setGroupStandings(loadedGroupStandings);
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

  const groupStageMatches = sortedMatches.filter(isGroupStageMatch);
  const playoffMatches = sortedMatches.filter(isPlayoffMatch);
  const assignableMatches = sortedMatches.filter((match) => !match.bracket_id);
  const availableGroupNames = useMemo(() => {
    const names = new Set(GROUP_OPTIONS.slice(0, 2));

    for (const team of teams) {
      if (team.group_name) names.add(team.group_name);
    }

    for (const row of groupStandings) {
      if (row.group_name && row.group_name !== "Без группы") {
        names.add(row.group_name);
      }
    }

    return [...names].sort();
  }, [groupStandings, teams]);
  const standingsByGroup = useMemo(() => {
    const grouped = new Map<string, GroupStandingRow[]>();

    for (const row of groupStandings) {
      grouped.set(row.group_name, [...(grouped.get(row.group_name) ?? []), row]);
    }

    return grouped;
  }, [groupStandings]);
  const groupMatchesByGroup = useMemo(() => {
    const grouped = new Map<string, BackendMatch[]>();

    for (const match of groupStageMatches) {
      const groupName = match.group_name || "Без группы";
      grouped.set(groupName, [...(grouped.get(groupName) ?? []), match]);
    }

    return grouped;
  }, [groupStageMatches]);

  const handleOpenCreateModal = (slot?: BracketSlotContext) => {
    const firstGroupName = availableGroupNames[0] ?? "A";

    setSlotContext(slot ?? null);
    setMatchForm({
      ...DEFAULT_MATCH_FORM,
      homeTeam: teams[0]?.name ?? "",
      awayTeam: teams[1]?.name ?? "",
      roundName: slot?.roundName ?? "",
      stageType: slot ? "playoff" : "group",
      groupName: firstGroupName,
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

    const baseRoundName =
      matchForm.roundName.trim() ||
      (matchForm.stageType === "group"
        ? `Группа ${matchForm.groupName}`
        : "Custom match");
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
          stage_type: matchForm.stageType,
          group_name: matchForm.stageType === "group" ? matchForm.groupName : null,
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

  const handleTeamGroupChange = async (teamId: string, groupName: string) => {
    if (!tournamentId) {
      return;
    }

    try {
      setIsSavingGroups(true);
      await updateTournamentTeamGroupRequest(
        tournamentId,
        teamId,
        groupName || null
      );
      await reloadPageData();
      setPageError("");
    } catch {
      setPageError("Не удалось сохранить группу команды");
    } finally {
      setIsSavingGroups(false);
    }
  };

  const handleAutoAssignGroups = async () => {
    if (!tournamentId) {
      return;
    }

    try {
      setIsSavingGroups(true);
      await autoAssignTournamentGroupsRequest(tournamentId, 2);
      await reloadPageData();
      setPageError("");
    } catch {
      setPageError("Не удалось назначить группы");
    } finally {
      setIsSavingGroups(false);
    }
  };

  const handleGeneratePlayoffFromGroups = async () => {
    if (!tournamentId) {
      return;
    }

    const selectedModeLabel =
      PLAYOFF_SIZE_OPTIONS.find((option) => option.value === playoffSize)
        ?.label ?? "Playoff";
    const confirmed = window.confirm(
      `Сформировать ${selectedModeLabel} из групп? Выйдет топ-${qualifiersPerGroup} каждой группы, текущая сетка будет обновлена.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setIsGeneratingPlayoff(true);
      await createPlayoffFromGroupsRequest(tournamentId, {
        playoff_size: playoffSize,
        qualifiers_per_group: qualifiersPerGroup,
      });
      await reloadPageData();
      setPageError("");
    } catch (error) {
      setPageError(
        error instanceof Error
          ? error.message
          : "Не удалось сформировать playoff из групп"
      );
    } finally {
      setIsGeneratingPlayoff(false);
    }
  };

  const handleDeleteMatch = async (match: BackendMatch) => {
    const confirmed = window.confirm(
      `Удалить матч ${match.home_team} vs ${match.away_team}? Это действие уберёт матч из списка и из слота сетки.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingMatchId(match.id);
      await deleteMatchRequest(match.id);
      setMatches((currentMatches) =>
        currentMatches.filter((currentMatch) => currentMatch.id !== match.id)
      );
      await reloadPageData();
      setPageError("");
    } catch (error) {
      setPageError(
        error instanceof Error ? error.message : "Не удалось удалить матч"
      );
    } finally {
      setDeletingMatchId("");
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
              onClick={handleAutoAssignGroups}
              disabled={!tournament || isSavingGroups}
            >
              {isSavingGroups ? "Сохраняем..." : "2 группы по seed"}
            </button>

            <div className="playoff-mode-controls">
              <label>
                <span>Старт сетки</span>
                <select
                  value={playoffSize}
                  onChange={(event) =>
                    setPlayoffSize(Number(event.target.value) as PlayoffSize)
                  }
                  disabled={!tournament || isGeneratingPlayoff}
                >
                  {PLAYOFF_SIZE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Из группы</span>
                <select
                  value={qualifiersPerGroup}
                  onChange={(event) =>
                    setQualifiersPerGroup(Number(event.target.value))
                  }
                  disabled={!tournament || isGeneratingPlayoff}
                >
                  <option value={1}>Топ-1</option>
                  <option value={2}>Топ-2</option>
                </select>
              </label>
            </div>

            <button
              type="button"
              className="match-list-demo"
              onClick={handleGeneratePlayoffFromGroups}
              disabled={!tournament || isGeneratingPlayoff}
            >
              {isGeneratingPlayoff ? "Формируем..." : "Playoff из групп"}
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

        {!isLoading && !viewError && (
          <section className="dota-groups-panel">
            <div className="dota-groups-header">
              <div>
                <p className="match-list-kicker">Dota group stage</p>
                <h2>Группы, таблица и история матчей</h2>
              </div>

              <button
                type="button"
                className="match-list-demo"
                onClick={handleAutoAssignGroups}
                disabled={!tournament || isSavingGroups}
              >
                2 группы по seed
              </button>
            </div>

            <div className="team-group-assignment">
              {teams.map((team) => (
                <label key={team.id}>
                  <span>{team.seed}. {team.name}</span>
                  <select
                    value={team.group_name ?? ""}
                    onChange={(event) =>
                      handleTeamGroupChange(team.id, event.target.value)
                    }
                    disabled={isSavingGroups}
                  >
                    <option value="">Без группы</option>
                    {GROUP_OPTIONS.map((groupName) => (
                      <option key={groupName} value={groupName}>
                        Группа {groupName}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div className="group-standings-grid">
              {availableGroupNames.map((groupName) => {
                const rows = standingsByGroup.get(groupName) ?? [];
                const groupMatches = groupMatchesByGroup.get(groupName) ?? [];

                return (
                  <article key={groupName} className="group-standings-card">
                    <div className="group-card-title">
                      <span>Группа {groupName}</span>
                      <strong>{rows.length} команд</strong>
                    </div>

                    <div className="group-standing-head">
                      <span>#</span>
                      <strong>Команда</strong>
                      <span>И</span>
                      <span>В</span>
                      <span>П</span>
                      <span>+/-</span>
                    </div>

                    {rows.map((row) => (
                      <div key={row.team_id} className="group-standing-row">
                        <span>{row.rank}</span>
                        <strong>{row.team_name}</strong>
                        <span>{row.played}</span>
                        <span>{row.wins}</span>
                        <span>{row.losses}</span>
                        <span>
                          {row.score_diff > 0 ? `+${row.score_diff}` : row.score_diff}
                        </span>
                      </div>
                    ))}

                    {rows.length === 0 && (
                      <p className="group-empty-note">Команды еще не назначены.</p>
                    )}

                    <div className="group-history">
                      <span>История матчей</span>
                      {groupMatches.slice(0, 5).map((match) => (
                        <Link
                          key={match.id}
                          to={`/match-control/${match.id}`}
                          className="group-history-row"
                        >
                          <strong>{match.home_team}</strong>
                          <em>{match.home_score} : {match.away_score}</em>
                          <strong>{match.away_team}</strong>
                          <small>{getStatusLabel(match.status)}</small>
                        </Link>
                      ))}

                      {groupMatches.length === 0 && (
                        <small>Групповые матчи еще не созданы.</small>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {!isLoading && !viewError && hasMatches && (
          <section className="match-list-content">
            <div className="match-column match-column-cyan">
              <div className="match-column-title">
                <h2>Групповые матчи</h2>
              </div>

              <div className="match-cards">
                {groupStageMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    onDelete={handleDeleteMatch}
                    isDeleting={deletingMatchId === match.id}
                  />
                ))}
              </div>
            </div>

            <div className="match-column match-column-orange">
              <div className="match-column-title">
                <h2>Playoff</h2>
              </div>

              <div className="match-cards">
                {playoffMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    onDelete={handleDeleteMatch}
                    isDeleting={deletingMatchId === match.id}
                  />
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
                      Стадия
                      <select
                        value={matchForm.stageType}
                        onChange={(event) =>
                          setMatchForm((currentForm) => ({
                            ...currentForm,
                            stageType: event.target.value as MatchFormState["stageType"],
                          }))
                        }
                      >
                        <option value="group">Групповой этап</option>
                        <option value="playoff">Playoff / showmatch</option>
                      </select>
                    </label>

                    <label>
                      Группа
                      <select
                        value={matchForm.groupName}
                        onChange={(event) =>
                          setMatchForm((currentForm) => ({
                            ...currentForm,
                            groupName: event.target.value,
                          }))
                        }
                        disabled={matchForm.stageType !== "group"}
                      >
                        {GROUP_OPTIONS.map((groupName) => (
                          <option key={groupName} value={groupName}>
                            Группа {groupName}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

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
