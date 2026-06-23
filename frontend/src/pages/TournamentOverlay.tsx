import { useEffect, useMemo, useState } from "react";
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
import "./TournamentOverlay.css";

type OverlayMode = "bracket" | "schedule";

type TournamentOverlayProps = {
  mode: OverlayMode;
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
        <div>
          <i>{getInitials(match.home_team)}</i>
          <span>{match.home_team}</span>
        </div>
        <b>VS</b>
        <div>
          <span>{match.away_team}</span>
          <i>{getInitials(match.away_team)}</i>
        </div>
      </div>

      <div className={`tournament-overlay-schedule-status status-${match.status}`}>
        {getStatusLabel(match.status)}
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

function TournamentOverlay({ mode }: TournamentOverlayProps) {
  const { tournamentId } = useParams();
  const [tournament, setTournament] = useState<BackendTournament | null>(null);
  const [bracketData, setBracketData] = useState<TournamentBracketData | null>(
    null
  );
  const [matches, setMatches] = useState<BackendMatch[]>([]);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!tournamentId) {
      setLoadError("Tournament is not selected");
      return;
    }

    let isCancelled = false;

    async function loadOverlayData() {
      try {
        const [loadedTournament, loadedMatches, loadedBracket] =
          await Promise.all([
            getTournamentRequest(tournamentId as string),
            getTournamentMatchesRequest(tournamentId as string),
            getTournamentBracketRequest(tournamentId as string),
          ]);

        if (!isCancelled) {
          setTournament(loadedTournament);
          setMatches(loadedMatches);
          setBracketData(loadedBracket);
          setLoadError("");
        }
      } catch {
        if (!isCancelled) {
          setLoadError("Tournament overlay unavailable");
        }
      }
    }

    loadOverlayData();
    const intervalId = window.setInterval(loadOverlayData, 5000);

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [tournamentId]);

  const scheduledMatches = useMemo(() => {
    return [...matches]
      .filter((match) => match.status !== "finished")
      .sort((firstMatch, secondMatch) => {
        const firstTime = new Date(
          firstMatch.start_time || firstMatch.created_at
        ).getTime();
        const secondTime = new Date(
          secondMatch.start_time || secondMatch.created_at
        ).getTime();

        return firstTime - secondTime;
      });
  }, [matches]);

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
            {mode === "bracket" ? "BRACKET" : "MATCH SCHEDULE"}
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
      </section>
    </main>
  );
}

export default TournamentOverlay;
