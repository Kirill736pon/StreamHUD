import { Link } from "react-router-dom";
import type { BracketMatch, TournamentBracketData } from "../api/client";
import "./TournamentBracket.css";

type TournamentBracketProps = {
  data: TournamentBracketData;
};

function getStatusLabel(status: string) {
  if (status === "live") return "В эфире";
  if (status === "finished") return "Завершён";
  if (status === "paused") return "Пауза";
  return "Запланирован";
}

function getWinner(match?: BracketMatch) {
  if (!match) return null;
  return match.winner_team || null;
}

function EmptyMatchCard({ label }: { label: string }) {
  return (
    <div className="visual-match visual-match-empty">
      <div className="visual-match-meta">
        <span>Waiting</span>
        <strong>{label}</strong>
      </div>

      <div className="visual-team">
        <span>TBD</span>
        <strong>0</strong>
      </div>

      <div className="visual-team">
        <span>TBD</span>
        <strong>0</strong>
      </div>
    </div>
  );
}

function MatchCard({
  match,
  label,
  side,
}: {
  match?: BracketMatch;
  label: string;
  side?: "left" | "right" | "center";
}) {
  if (!match) {
    return <EmptyMatchCard label={label} />;
  }

  const winner = getWinner(match);

  return (
    <Link
      to={`/match-control/${match.id}`}
      className={`visual-match visual-match-${match.status} visual-match-${side ?? "left"}`}
    >
      <div className="visual-match-meta">
        <span>{getStatusLabel(match.status)}</span>
        <strong>{label}</strong>
      </div>

      <div
        className={
          winner === match.home_team
            ? "visual-team visual-team-winner"
            : "visual-team"
        }
      >
        <span>{match.home_team}</span>
        <strong>{match.home_score}</strong>
      </div>

      <div
        className={
          winner === match.away_team
            ? "visual-team visual-team-winner"
            : "visual-team"
        }
      >
        <span>{match.away_team}</span>
        <strong>{match.away_score}</strong>
      </div>

      {winner && <div className="visual-winner">Winner: {winner}</div>}
    </Link>
  );
}

function TournamentBracket({ data }: TournamentBracketProps) {
  const quarterFinals = data.rounds.find((round) => round.round_index === 1)?.matches ?? [];
  const semiFinals = data.rounds.find((round) => round.round_index === 2)?.matches ?? [];
  const finalMatch = data.rounds.find((round) => round.round_index === 3)?.matches?.[0];

  const leftQuarterFinals = quarterFinals.slice(0, 2);
  const rightQuarterFinals = quarterFinals.slice(2, 4);

  const leftSemiFinal = semiFinals[0];
  const rightSemiFinal = semiFinals[1];

  return (
    <section className="visual-bracket-section">
      <div className="visual-bracket-header">
        <div>
          <p className="visual-bracket-kicker">Adaptive bracket</p>
          <h2>Турнирная сетка</h2>
          <span>
            {data.tournament_title} · {data.teams.length} команд ·{" "}
            {data.rounds.length} раунда
          </span>
        </div>
      </div>

      <div className="visual-bracket-scroll">
        <div className="visual-bracket-board">
          <div className="connector connector-left-top-a" />
          <div className="connector connector-left-top-b" />
          <div className="connector connector-left-top-vertical" />
          <div className="connector connector-left-to-final" />

          <div className="connector connector-left-bottom-a" />
          <div className="connector connector-left-bottom-b" />
          <div className="connector connector-left-bottom-vertical" />
          <div className="connector connector-left-bottom-to-final" />

          <div className="connector connector-right-top-a" />
          <div className="connector connector-right-top-b" />
          <div className="connector connector-right-top-vertical" />
          <div className="connector connector-right-to-final" />

          <div className="connector connector-right-bottom-a" />
          <div className="connector connector-right-bottom-b" />
          <div className="connector connector-right-bottom-vertical" />
          <div className="connector connector-right-bottom-to-final" />

          <div className="bracket-node node-qf-left-1">
            <MatchCard match={leftQuarterFinals[0]} label="QF #1" side="left" />
          </div>

          <div className="bracket-node node-qf-left-2">
            <MatchCard match={leftQuarterFinals[1]} label="QF #2" side="left" />
          </div>

          <div className="bracket-node node-sf-left">
            <MatchCard match={leftSemiFinal} label="SF #1" side="left" />
          </div>

          <div className="bracket-node node-final">
            <MatchCard match={finalMatch} label="Final" side="center" />
          </div>

          <div className="bracket-node node-sf-right">
            <MatchCard match={rightSemiFinal} label="SF #2" side="right" />
          </div>

          <div className="bracket-node node-qf-right-1">
            <MatchCard match={rightQuarterFinals[0]} label="QF #3" side="right" />
          </div>

          <div className="bracket-node node-qf-right-2">
            <MatchCard match={rightQuarterFinals[1]} label="QF #4" side="right" />
          </div>
        </div>
      </div>
    </section>
  );
}

export default TournamentBracket;