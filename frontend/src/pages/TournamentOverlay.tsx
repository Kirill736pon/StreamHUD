import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  getTournamentBracketRequest,
  getTournamentMatchesRequest,
  getTournamentRequest,
  type BackendMatch,
  type BackendTournament,
  type BracketMatch,
  type TournamentBracketData,
} from "../api/client";
import { useWebSocket } from "../context/WebSocketContext";
import "./TournamentOverlay.css";

type OverlayMode = "bracket" | "schedule" | "standings";

type TournamentOverlayProps = {
  mode: OverlayMode;
};

type TournamentWsMessage = {
  channel?: string;
  data: unknown;
};

type StandingRow = {
  teamName: string;
  played: number;
  wins: number;
  losses: number;
  scoreFor: number;
  scoreAgainst: number;
  scoreDiff: number;
};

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
    return new Intl.DateTimeFormat("en", {
      day: "2-digit",
      month: "short",
    }).format(new Date(value));
  } catch {
    return "TBA";
  }
}

function formatTime(value?: string | null) {
  if (!value) return "TBA";

  try {
    return new Intl.DateTimeFormat("en", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return "TBA";
  }
}

function getStatusLabel(status: string) {
  if (status === "live") return "LIVE";
  if (status === "paused") return "PAUSED";
  if (status === "finished") return "FINAL";
  return "NEXT";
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

function buildStandings(
  matches: BackendMatch[],
  bracketData: TournamentBracketData | null
) {
  const rowsByTeam = new Map<string, StandingRow>();

  const ensureTeam = (teamName: string) => {
    if (!teamName || isPlaceholderTeam(teamName)) {
      return null;
    }

    if (!rowsByTeam.has(teamName)) {
      rowsByTeam.set(teamName, {
        teamName,
        played: 0,
        wins: 0,
        losses: 0,
        scoreFor: 0,
        scoreAgainst: 0,
        scoreDiff: 0,
      });
    }

    return rowsByTeam.get(teamName)!;
  };

  for (const team of bracketData?.teams ?? []) {
    ensureTeam(team.name);
  }

  for (const match of matches) {
    ensureTeam(match.home_team);
    ensureTeam(match.away_team);

    if (match.status !== "finished" || match.home_score === match.away_score) {
      continue;
    }

    const homeRow = ensureTeam(match.home_team);
    const awayRow = ensureTeam(match.away_team);

    if (!homeRow || !awayRow) {
      continue;
    }

    const homeWon = match.home_score > match.away_score;

    homeRow.played += 1;
    homeRow.scoreFor += match.home_score;
    homeRow.scoreAgainst += match.away_score;
    homeRow.scoreDiff = homeRow.scoreFor - homeRow.scoreAgainst;

    awayRow.played += 1;
    awayRow.scoreFor += match.away_score;
    awayRow.scoreAgainst += match.home_score;
    awayRow.scoreDiff = awayRow.scoreFor - awayRow.scoreAgainst;

    if (homeWon) {
      homeRow.wins += 1;
      awayRow.losses += 1;
    } else {
      awayRow.wins += 1;
      homeRow.losses += 1;
    }
  }

  return [...rowsByTeam.values()].sort((firstTeam, secondTeam) => {
    const winsDiff = secondTeam.wins - firstTeam.wins;

    if (winsDiff !== 0) {
      return winsDiff;
    }

    const scoreDiff = secondTeam.scoreDiff - firstTeam.scoreDiff;

    if (scoreDiff !== 0) {
      return scoreDiff;
    }

    return firstTeam.teamName.localeCompare(secondTeam.teamName);
  });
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
}: {
  match: BackendMatch;
  index: number;
}) {
  const showScore =
    match.status === "live" ||
    match.status === "paused" ||
    match.status === "finished";
  const winner = getBackendMatchWinner(match);

  return (
    <article className="tournament-overlay-schedule-card">
      <div className="tournament-overlay-schedule-index">
        {String(index + 1).padStart(2, "0")}
      </div>

      <div className="tournament-overlay-schedule-time">
        <span>{formatDate(match.start_time || match.created_at)}</span>
        <strong>{formatTime(match.start_time || match.created_at)}</strong>
      </div>

      <div className="tournament-overlay-schedule-teams">
        <div className={winner === match.home_team ? "schedule-team-winner" : ""}>
          <i>{getInitials(match.home_team)}</i>
          <span>{match.home_team}</span>
        </div>
        <b>VS</b>
        <div className={winner === match.away_team ? "schedule-team-winner" : ""}>
          <span>{match.away_team}</span>
          <i>{getInitials(match.away_team)}</i>
        </div>
      </div>

      <div className={`tournament-overlay-schedule-status status-${match.status}`}>
        <span>{getStatusLabel(match.status)}</span>
        {showScore && <strong>{match.home_score} : {match.away_score}</strong>}
      </div>
    </article>
  );
}

function ScheduleOverlay({ matches }: { matches: BackendMatch[] }) {
  const visibleMatches = matches.slice(0, 6);

  return (
    <div className="tournament-overlay-schedule-list">
      {visibleMatches.map((match, index) => (
        <ScheduleMatchCard key={match.id} match={match} index={index} />
      ))}

      {visibleMatches.length === 0 && (
        <section className="tournament-overlay-empty">
          Match schedule is being prepared
        </section>
      )}
    </div>
  );
}

function StandingsOverlay({ rows }: { rows: StandingRow[] }) {
  const visibleRows = rows.slice(0, 8);

  return (
    <div className="tournament-overlay-standings">
      <div className="tournament-overlay-standings-head">
        <span>#</span>
        <strong>Team</strong>
        <span>W</span>
        <span>L</span>
        <span>+/-</span>
      </div>

      {visibleRows.map((row, index) => (
        <article key={row.teamName} className="tournament-overlay-standing-row">
          <span>{String(index + 1).padStart(2, "0")}</span>
          <strong>{row.teamName}</strong>
          <span>{row.wins}</span>
          <span>{row.losses}</span>
          <span>{row.scoreDiff > 0 ? `+${row.scoreDiff}` : row.scoreDiff}</span>
        </article>
      ))}

      {visibleRows.length === 0 && (
        <section className="tournament-overlay-empty">
          Standings are being prepared
        </section>
      )}
    </div>
  );
}

function TournamentOverlay({ mode }: TournamentOverlayProps) {
  const { tournamentId } = useParams();
  const { subscribe, unsubscribe, addListener, removeListener } = useWebSocket();
  const [tournament, setTournament] = useState<BackendTournament | null>(null);
  const [bracketData, setBracketData] = useState<TournamentBracketData | null>(
    null
  );
  const [matches, setMatches] = useState<BackendMatch[]>([]);
  const [loadError, setLoadError] = useState("");

  const loadOverlayData = useCallback(async () => {
    if (!tournamentId) {
      setLoadError("Tournament is not selected");
      return;
    }

    try {
      const [loadedTournament, loadedMatches, loadedBracket] =
        await Promise.all([
          getTournamentRequest(tournamentId),
          getTournamentMatchesRequest(tournamentId),
          getTournamentBracketRequest(tournamentId),
        ]);

      setTournament(loadedTournament);
      setMatches(loadedMatches);
      setBracketData(loadedBracket);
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
    };

    const handleBracketUpdated = (message: TournamentWsMessage) => {
      if (!isCurrentTournamentMessage(message)) {
        return;
      }

      setBracketData(message.data as TournamentBracketData);
      void getTournamentMatchesRequest(tournamentId)
        .then((loadedMatches) => setMatches(loadedMatches))
        .catch(() => undefined);
    };

    subscribe(channel);
    addListener("match_created", handleMatchEvent);
    addListener("match_updated", handleMatchEvent);
    addListener("score_updated", handleMatchEvent);
    addListener("timer_updated", handleMatchEvent);
    addListener("match_deleted", handleMatchDeleted);
    addListener("bracket_updated", handleBracketUpdated);

    return () => {
      unsubscribe(channel);
      removeListener("match_created", handleMatchEvent);
      removeListener("match_updated", handleMatchEvent);
      removeListener("score_updated", handleMatchEvent);
      removeListener("timer_updated", handleMatchEvent);
      removeListener("match_deleted", handleMatchDeleted);
      removeListener("bracket_updated", handleBracketUpdated);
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

  const standingsRows = useMemo(
    () => buildStandings(matches, bracketData),
    [bracketData, matches]
  );

  const overlayLabel =
    mode === "bracket"
      ? "BRACKET"
      : mode === "schedule"
        ? "MATCH SCHEDULE"
        : "STANDINGS";

  return (
    <main className="tournament-overlay-page">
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
          <ScheduleOverlay matches={scheduledMatches} />
        )}

        {!loadError && mode === "standings" && (
          <StandingsOverlay rows={standingsRows} />
        )}
      </section>
    </main>
  );
}

export default TournamentOverlay;
