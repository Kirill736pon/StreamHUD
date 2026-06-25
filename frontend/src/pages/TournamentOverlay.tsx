import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import {
  getTournamentBracketRequest,
  getTournamentGroupStandingsRequest,
  getTournamentMatchesRequest,
  getTournamentRequest,
  type BackendMatch,
  type BackendTournament,
  type BracketMatch,
  type GroupStandingRow,
  type TournamentBracketData,
} from "../api/client";
import { useWebSocket } from "../context/WebSocketContext";
import "./TournamentOverlay.css";

type OverlayMode = "bracket" | "schedule" | "standings";

type TournamentOverlayProps = {
  mode: OverlayMode;
};

type OverlayTheme = "cyan" | "violet" | "gold";

type TournamentWsMessage = {
  channel?: string;
  data: unknown;
};

type StandingGroup = {
  groupName: string;
  rows: GroupStandingRow[];
};

const MOSCOW_TIME_ZONE = "Europe/Moscow";
const MAX_SCHEDULE_MATCHES = 9;

function getInitials(teamName: string) {
  return (
    teamName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("") || "TH"
  );
}

function formatDate(value?: string | null) {
  if (!value) return "TBA";

  try {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "short",
      timeZone: MOSCOW_TIME_ZONE,
    }).format(new Date(value));
  } catch {
    return "TBA";
  }
}

function formatTime(value?: string | null) {
  if (!value) return "TBA";

  try {
    return new Intl.DateTimeFormat("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: MOSCOW_TIME_ZONE,
    }).format(new Date(value));
  } catch {
    return "TBA";
  }
}

function getStatusLabel(status: string) {
  if (status === "live") return "LIVE";
  if (status === "paused") return "ПАУЗА";
  if (status === "finished") return "ИТОГ";
  return "СКОРО";
}

function getCountdownLabel(status: string) {
  if (status === "live") return "СЕЙЧАС";
  if (status === "paused") return "ПАУЗА";
  if (status === "finished") return "СЧЕТ";
  return "СТАРТ ЧЕРЕЗ";
}

function formatCountdown(value: string | null | undefined, now: number, status: string) {
  if (status === "live") return "В эфире";
  if (status === "paused") return "Матч на паузе";
  if (status === "finished") return "Завершен";
  if (!value) return "TBA";

  const startTime = new Date(value).getTime();

  if (Number.isNaN(startTime)) {
    return "TBA";
  }

  const diff = startTime - now;

  if (diff <= 0) {
    return "Начинается";
  }

  const totalMinutes = Math.ceil(diff / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days} д ${hours} ч`;
  }

  if (hours > 0) {
    return `${hours} ч ${minutes} мин`;
  }

  return `${Math.max(minutes, 1)} мин`;
}

function getOverlayTheme(search: string): OverlayTheme {
  const theme = new URLSearchParams(search).get("theme");

  if (theme === "violet" || theme === "gold" || theme === "cyan") {
    return theme;
  }

  return "cyan";
}

function getWinner(match: BracketMatch) {
  if (match.winner_team) return match.winner_team;

  if (match.status !== "finished" || match.home_score === match.away_score) {
    return null;
  }

  return match.home_score > match.away_score ? match.home_team : match.away_team;
}

function isPlaceholderTeam(teamName: string) {
  const normalizedTeamName = teamName.trim().toLowerCase();

  return normalizedTeamName === "tbd" || normalizedTeamName.startsWith("winner ");
}

function TeamLogo({
  teamName,
  side = "home",
  size = "default",
}: {
  teamName: string;
  side?: "home" | "away" | "neutral";
  size?: "default" | "small";
}) {
  const placeholder = isPlaceholderTeam(teamName);

  return (
    <i
      className={`tournament-overlay-team-logo tournament-overlay-team-logo-${side} tournament-overlay-team-logo-${size} ${
        placeholder ? "tournament-overlay-team-logo-placeholder" : ""
      }`}
    >
      {placeholder ? "?" : getInitials(teamName)}
    </i>
  );
}

function isRealMatch(match: Pick<BackendMatch, "home_team" | "away_team">) {
  return !isPlaceholderTeam(match.home_team) && !isPlaceholderTeam(match.away_team);
}

function getBackendMatchWinner(match: BackendMatch) {
  if (match.status !== "finished" || match.home_score === match.away_score) {
    return null;
  }

  return match.home_score > match.away_score ? match.home_team : match.away_team;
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

function sortOverlayMatches(matches: BackendMatch[]) {
  const statusWeight: Record<string, number> = {
    live: 0,
    paused: 1,
    scheduled: 2,
    finished: 3,
  };

  return [...matches].sort((firstMatch, secondMatch) => {
    const statusDiff =
      (statusWeight[firstMatch.status] ?? 4) -
      (statusWeight[secondMatch.status] ?? 4);

    if (statusDiff !== 0) {
      return statusDiff;
    }

    const firstTime = new Date(
      firstMatch.start_time || firstMatch.created_at
    ).getTime();
    const secondTime = new Date(
      secondMatch.start_time || secondMatch.created_at
    ).getTime();

    if (firstMatch.status === "finished" && secondMatch.status === "finished") {
      return secondTime - firstTime;
    }

    return firstTime - secondTime;
  });
}

function buildStandingGroups(rows: GroupStandingRow[]): StandingGroup[] {
  const groups = new Map<string, GroupStandingRow[]>();

  for (const row of rows) {
    const groupName = row.group_name || "Без группы";
    groups.set(groupName, [...(groups.get(groupName) ?? []), row]);
  }

  return [...groups.entries()]
    .sort(([firstGroup], [secondGroup]) => firstGroup.localeCompare(secondGroup))
    .map(([groupName, groupRows]) => ({
      groupName,
      rows: [...groupRows].sort((firstRow, secondRow) => {
        const rankDiff = firstRow.rank - secondRow.rank;

        if (rankDiff !== 0) {
          return rankDiff;
        }

        return firstRow.team_name.localeCompare(secondRow.team_name);
      }),
    }));
}

function getRoundShortName(roundName: string) {
  const normalizedRoundName = roundName.toLowerCase();

  if (normalizedRoundName.includes("quarter")) return "QF";
  if (normalizedRoundName.includes("semi")) return "SF";
  if (normalizedRoundName.includes("final")) return "FINAL";

  return roundName.toUpperCase();
}

function BracketTeamRow({
  teamName,
  score,
  isWinner,
}: {
  teamName: string;
  score: number;
  isWinner: boolean;
}) {
  const placeholder = isPlaceholderTeam(teamName);

  return (
    <div
      className={`tournament-overlay-team-row ${
        isWinner ? "tournament-overlay-team-row-winner" : ""
      } ${placeholder ? "tournament-overlay-team-row-placeholder" : ""}`}
    >
      <span>{placeholder ? "TBD" : teamName}</span>
      <strong>{score}</strong>
    </div>
  );
}

function BracketMatchCard({ match }: { match: BracketMatch }) {
  const winner = getWinner(match);
  const empty =
    isPlaceholderTeam(match.home_team) || isPlaceholderTeam(match.away_team);

  return (
    <article
      className={`tournament-overlay-bracket-card tournament-overlay-match-${match.status} ${
        empty ? "tournament-overlay-bracket-card-empty" : ""
      }`}
    >
      <div className="tournament-overlay-card-head">
        <span>{getStatusLabel(match.status)}</span>
        <strong>Match {match.bracket_order}</strong>
      </div>

      <BracketTeamRow
        teamName={match.home_team}
        score={match.home_score}
        isWinner={winner === match.home_team}
      />
      <BracketTeamRow
        teamName={match.away_team}
        score={match.away_score}
        isWinner={winner === match.away_team}
      />
    </article>
  );
}

function BracketOverlay({ data }: { data: TournamentBracketData }) {
  return (
    <div className="tournament-overlay-bracket-grid">
      {data.rounds.map((round) => (
        <section key={round.round_index} className="tournament-overlay-round">
          <div className="tournament-overlay-round-title">
            <span>Round {round.round_index}</span>
            <strong>{getRoundShortName(round.round_name)}</strong>
          </div>

          <div className="tournament-overlay-round-matches">
            {round.matches.map((match) => (
              <BracketMatchCard key={match.id} match={match} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function ScheduleMatchCard({
  match,
  index,
  now,
  compact,
}: {
  match: BackendMatch;
  index: number;
  now: number;
  compact: boolean;
}) {
  const showScore =
    match.status === "live" ||
    match.status === "paused" ||
    match.status === "finished";
  const winner = getBackendMatchWinner(match);
  const startValue = match.start_time || match.created_at;

  return (
    <article
      className={`tournament-overlay-schedule-card ${
        compact ? "tournament-overlay-schedule-card-compact" : ""
      }`}
    >
      <div className="tournament-overlay-schedule-index">
        {String(index + 1).padStart(2, "0")}
      </div>

      <div className="tournament-overlay-schedule-time">
        <span>{formatDate(startValue)}</span>
        <strong>{formatTime(startValue)}</strong>
        <em>МСК</em>
      </div>

      <div className="tournament-overlay-schedule-teams">
        <div className={winner === match.home_team ? "schedule-team-winner" : ""}>
          <TeamLogo teamName={match.home_team} side="home" />
          <span>{match.home_team}</span>
        </div>
        <b>VS</b>
        <div className={winner === match.away_team ? "schedule-team-winner" : ""}>
          <span>{match.away_team}</span>
          <TeamLogo teamName={match.away_team} side="away" />
        </div>
      </div>

      <div className={`tournament-overlay-schedule-status status-${match.status}`}>
        <span>{getCountdownLabel(match.status)}</span>
        <strong>
          {showScore
            ? `${match.home_score} : ${match.away_score}`
            : formatCountdown(startValue, now, match.status)}
        </strong>
        {!showScore && <small>{getStatusLabel(match.status)}</small>}
      </div>
    </article>
  );
}

function ScheduleOverlay({
  matches,
  now,
}: {
  matches: BackendMatch[];
  now: number;
}) {
  const visibleMatches = matches.slice(0, MAX_SCHEDULE_MATCHES);
  const hiddenMatchesCount = Math.max(matches.length - visibleMatches.length, 0);
  const compact = visibleMatches.length > 5;

  return (
    <div
      className={`tournament-overlay-schedule-list ${
        compact ? "tournament-overlay-schedule-list-compact" : ""
      }`}
    >
      {visibleMatches.map((match, index) => (
        <ScheduleMatchCard
          key={match.id}
          match={match}
          index={index}
          now={now}
          compact={compact}
        />
      ))}

      {hiddenMatchesCount > 0 && (
        <div className="tournament-overlay-schedule-more">
          Еще {hiddenMatchesCount} матчей в расписании
        </div>
      )}

      {visibleMatches.length === 0 && (
        <section className="tournament-overlay-empty">
          Расписание готовится
        </section>
      )}
    </div>
  );
}

function StandingsOverlay({ groups }: { groups: StandingGroup[] }) {
  const rows = groups.flatMap((group) => group.rows);
  const totalPlayed = Math.floor(
    rows.reduce((sum, row) => sum + row.played, 0) / 2
  );

  return (
    <div className="tournament-overlay-standings">
      <div className="tournament-overlay-standings-summary">
        <span>
          {groups.length} групп / {rows.length} команд
        </span>
        <strong>{totalPlayed} матчей сыграно</strong>
      </div>

      {groups.map((group) => (
        <section
          key={group.groupName}
          className="tournament-overlay-standing-group"
        >
          <div className="tournament-overlay-standing-group-title">
            <span>Группа {group.groupName}</span>
            <strong>{group.rows.length} команд</strong>
          </div>

          <div className="tournament-overlay-standings-head">
            <span>#</span>
            <strong>Команда</strong>
            <span>И</span>
            <span>В</span>
            <span>П</span>
            <span>+/-</span>
          </div>

          {group.rows.map((row) => (
            <article
              key={row.team_id}
              className="tournament-overlay-standing-row"
            >
              <span>{String(row.rank).padStart(2, "0")}</span>
              <div className="tournament-overlay-standing-team">
                <TeamLogo teamName={row.team_name} side="neutral" size="small" />
                <strong>{row.team_name}</strong>
              </div>
              <span>{row.played}</span>
              <span>{row.wins}</span>
              <span>{row.losses}</span>
              <span>
                {row.score_diff > 0 ? `+${row.score_diff}` : row.score_diff}
              </span>
            </article>
          ))}
        </section>
      ))}

      {rows.length === 0 && (
        <section className="tournament-overlay-empty">
          Таблица готовится
        </section>
      )}
    </div>
  );
}

function TournamentOverlay({ mode }: TournamentOverlayProps) {
  const { tournamentId } = useParams();
  const location = useLocation();
  const { subscribe, unsubscribe, addListener, removeListener } = useWebSocket();
  const [tournament, setTournament] = useState<BackendTournament | null>(null);
  const [bracketData, setBracketData] = useState<TournamentBracketData | null>(
    null
  );
  const [matches, setMatches] = useState<BackendMatch[]>([]);
  const [groupStandings, setGroupStandings] = useState<GroupStandingRow[]>([]);
  const [loadError, setLoadError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const overlayTheme = useMemo(
    () => getOverlayTheme(location.search),
    [location.search]
  );

  const loadOverlayData = useCallback(async () => {
    if (!tournamentId) {
      setLoadError("Tournament is not selected");
      return;
    }

    try {
      const [
        loadedTournament,
        loadedMatches,
        loadedBracket,
        loadedGroupStandings,
      ] =
        await Promise.all([
          getTournamentRequest(tournamentId),
          getTournamentMatchesRequest(tournamentId),
          getTournamentBracketRequest(tournamentId),
          getTournamentGroupStandingsRequest(tournamentId),
        ]);

      setTournament(loadedTournament);
      setMatches(loadedMatches);
      setBracketData(loadedBracket);
      setGroupStandings(loadedGroupStandings);
      setLoadError("");
    } catch {
      setLoadError("Tournament overlay unavailable");
    }
  }, [tournamentId]);

  useEffect(() => {
    void loadOverlayData();

    const intervalId = window.setInterval(() => {
      void loadOverlayData();
    }, 5000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [loadOverlayData]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (!tournamentId) {
      return;
    }

    const channel = `tournament:${tournamentId}`;
    const isCurrentTournamentMessage = (message: TournamentWsMessage) =>
      !message.channel || message.channel === channel;

    const refreshBracket = () => {
      void getTournamentBracketRequest(tournamentId)
        .then((loadedBracket) => setBracketData(loadedBracket))
        .catch(() => undefined);
    };

    const refreshStandings = () => {
      void getTournamentGroupStandingsRequest(tournamentId)
        .then((loadedStandings) => setGroupStandings(loadedStandings))
        .catch(() => undefined);
    };

    const handleMatchEvent = (message: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(message)) {
        return;
      }

      const updatedMatch = message.data as BackendMatch;
      if (!updatedMatch?.id) {
        return;
      }

      setMatches((currentMatches) =>
        sortOverlayMatches(upsertMatch(currentMatches, updatedMatch))
      );
      refreshBracket();
      refreshStandings();
    };

    const handleMatchDeleted = (message: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(message)) {
        return;
      }

      const deletedId = (message.data as { id?: string }).id;
      if (!deletedId) {
        return;
      }

      setMatches((currentMatches) =>
        currentMatches.filter((match) => match.id !== deletedId)
      );
      refreshBracket();
      refreshStandings();
    };

    const handleBracketUpdated = (message: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(message)) {
        return;
      }

      setBracketData(message.data as TournamentBracketData);
      void getTournamentMatchesRequest(tournamentId)
        .then((loadedMatches) => setMatches(loadedMatches))
        .catch(() => undefined);
      refreshStandings();
    };

    const handleTournamentUpdated = (message: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(message)) {
        return;
      }

      refreshStandings();
    };

    subscribe(channel);
    addListener("match_created", handleMatchEvent);
    addListener("match_updated", handleMatchEvent);
    addListener("score_updated", handleMatchEvent);
    addListener("timer_updated", handleMatchEvent);
    addListener("match_deleted", handleMatchDeleted);
    addListener("bracket_updated", handleBracketUpdated);
    addListener("tournament_updated", handleTournamentUpdated);

    return () => {
      unsubscribe(channel);
      removeListener("match_created", handleMatchEvent);
      removeListener("match_updated", handleMatchEvent);
      removeListener("score_updated", handleMatchEvent);
      removeListener("timer_updated", handleMatchEvent);
      removeListener("match_deleted", handleMatchDeleted);
      removeListener("bracket_updated", handleBracketUpdated);
      removeListener("tournament_updated", handleTournamentUpdated);
    };
  }, [
    tournamentId,
    subscribe,
    unsubscribe,
    addListener,
    removeListener,
  ]);

  const scheduledMatches = useMemo(() => {
    return sortOverlayMatches(matches.filter(isRealMatch));
  }, [matches]);

  const standingGroups = useMemo(
    () => buildStandingGroups(groupStandings),
    [groupStandings]
  );

  const overlayLabel =
    mode === "bracket"
      ? "СЕТКА"
      : mode === "schedule"
        ? "РАСПИСАНИЕ"
        : "ТАБЛИЦА";

  return (
    <main
      className={`tournament-overlay-page tournament-overlay-mode-${mode} tournament-overlay-theme-${overlayTheme}`}
    >
      <section className="tournament-overlay-stage">
        <div className="tournament-overlay-frame" />

        <header className="tournament-overlay-header">
          <div>
            <p>DOTA 2 TOURNAMENT</p>
            <h1>{tournament?.title ?? "Tournament"}</h1>
          </div>

          <div className="tournament-overlay-badge">
            {overlayLabel}
          </div>
        </header>

        {loadError && (
          <section className="tournament-overlay-empty">{loadError}</section>
        )}

        {!loadError && mode === "bracket" && bracketData && (
          <BracketOverlay data={bracketData} />
        )}

        {!loadError && mode === "schedule" && (
          <ScheduleOverlay matches={scheduledMatches} now={now} />
        )}

        {!loadError && mode === "standings" && (
          <StandingsOverlay groups={standingGroups} />
        )}
      </section>
    </main>
  );
}

export default TournamentOverlay;
