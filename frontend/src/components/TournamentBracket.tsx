import { Link } from "react-router-dom";
import type { BracketMatch, TournamentBracketData } from "../api/client";
import "./TournamentBracket.css";

type BracketSlotPayload = {
  slotKey: string;
  label: string;
  roundName: string;
  roundIndex: number;
  bracketOrder: number;
};

type TournamentBracketProps = {
  data: TournamentBracketData;
  onAssignSlot?: (slot: BracketSlotPayload) => void;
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

function getMatch(
  data: TournamentBracketData,
  roundIndex: number,
  bracketOrder: number
) {
  return data.rounds
    .find((round) => round.round_index === roundIndex)
    ?.matches.find((match) => match.bracket_order === bracketOrder);
}

function isByeMatch(match?: BracketMatch) {
  if (!match) return false;

  return (
    match.home_team.toUpperCase() === "BYE" ||
    match.away_team.toUpperCase() === "BYE"
  );
}

function isPlaceholderTeam(teamName?: string | null) {
  if (!teamName) return true;

  const normalizedTeamName = teamName.trim().toLowerCase();

  return normalizedTeamName === "tbd" || normalizedTeamName.startsWith("winner ");
}

function isEmptyBracketMatch(match?: BracketMatch) {
  if (!match) return true;

  return isPlaceholderTeam(match.home_team) || isPlaceholderTeam(match.away_team);
}

function MatchCard({
  match,
  label,
  variant = "default",
  onAssignSlot,
}: {
  match?: BracketMatch;
  label: string;
  variant?: "default" | "final";
  onAssignSlot?: (slot: BracketSlotPayload) => void;
}) {
  const isEmpty = isEmptyBracketMatch(match);

  if (!match || isEmpty) {
    const homeLabel = match?.home_team ?? "TBD";
    const awayLabel = match?.away_team ?? "TBD";

    return (
      <div className={`bracket-card bracket-card-empty bracket-card-${variant}`}>
        <div className="bracket-card-meta">
          <span>Waiting</span>
          <strong>{label}</strong>
        </div>

        <div className="bracket-team-row">
          <span>{homeLabel}</span>
          <strong>0</strong>
        </div>

        <div className="bracket-team-row">
          <span>{awayLabel}</span>
          <strong>0</strong>
        </div>

        {match?.template_slot_key && onAssignSlot && (
          <button
            type="button"
            className="bracket-add-match-button"
            onClick={() =>
              onAssignSlot({
                slotKey: match.template_slot_key as string,
                label,
                roundName: match.round_name,
                roundIndex: match.round_index,
                bracketOrder: match.bracket_order,
              })
            }
          >
            + Добавить матч
          </button>
        )}
      </div>
    );
  }

  const winner = getWinner(match);
  const bye = isByeMatch(match);

  return (
    <Link
      to={`/match-control/${match.id}`}
      className={`bracket-card bracket-card-${match.status} bracket-card-${variant} ${
        bye ? "bracket-card-bye" : ""
      }`}
    >
      <div className="bracket-card-meta">
        <span>{getStatusLabel(match.status)}</span>
        <strong>{label}</strong>
      </div>

      <div
        className={
          winner === match.home_team
            ? "bracket-team-row bracket-team-row-winner"
            : "bracket-team-row"
        }
      >
        <span>{match.home_team}</span>
        <strong>{match.home_score}</strong>
      </div>

      <div
        className={
          winner === match.away_team
            ? "bracket-team-row bracket-team-row-winner"
            : "bracket-team-row"
        }
      >
        <span>{match.away_team}</span>
        <strong>{match.away_score}</strong>
      </div>

      {winner && <div className="bracket-winner">Winner: {winner}</div>}
    </Link>
  );
}

function BracketEightTeams({
  data,
  onAssignSlot,
}: {
  data: TournamentBracketData;
  onAssignSlot?: (slot: BracketSlotPayload) => void;
}) {
  const qf1 = getMatch(data, 1, 1);
  const qf2 = getMatch(data, 1, 2);
  const qf3 = getMatch(data, 1, 3);
  const qf4 = getMatch(data, 1, 4);

  const sf1 = getMatch(data, 2, 1);
  const sf2 = getMatch(data, 2, 2);

  const final = getMatch(data, 3, 1);

  return (
    <div className="bracket-board bracket-board-8">
      <div className="line line-left-qf1" />
      <div className="line line-left-qf2" />
      <div className="line line-left-vertical" />
      <div className="line line-left-sf" />
      <div className="line line-left-final" />

      <div className="line line-right-qf1" />
      <div className="line line-right-qf2" />
      <div className="line line-right-vertical" />
      <div className="line line-right-sf" />
      <div className="line line-right-final" />

      <div className="bracket-node node-8-qf-left-1">
        <MatchCard match={qf1} label="QF #1" onAssignSlot={onAssignSlot} />
      </div>

      <div className="bracket-node node-8-qf-left-2">
        <MatchCard match={qf2} label="QF #2" onAssignSlot={onAssignSlot} />
      </div>

      <div className="bracket-node node-8-sf-left">
        <MatchCard match={sf1} label="SF #1" onAssignSlot={onAssignSlot} />
      </div>

      <div className="bracket-node node-8-final">
        <MatchCard
          match={final}
          label="Final"
          variant="final"
          onAssignSlot={onAssignSlot}
        />
      </div>

      <div className="bracket-node node-8-sf-right">
        <MatchCard match={sf2} label="SF #2" onAssignSlot={onAssignSlot} />
      </div>

      <div className="bracket-node node-8-qf-right-1">
        <MatchCard match={qf3} label="QF #3" onAssignSlot={onAssignSlot} />
      </div>

      <div className="bracket-node node-8-qf-right-2">
        <MatchCard match={qf4} label="QF #4" onAssignSlot={onAssignSlot} />
      </div>
    </div>
  );
}

function BracketFourTeams({
  data,
  onAssignSlot,
}: {
  data: TournamentBracketData;
  onAssignSlot?: (slot: BracketSlotPayload) => void;
}) {
  const sf1 = getMatch(data, 1, 1);
  const sf2 = getMatch(data, 1, 2);
  const final = getMatch(data, 2, 1);

  return (
    <div className="bracket-board bracket-board-4">
      <div className="line line-4-left-final" />
      <div className="line line-4-right-final" />

      <div className="bracket-node node-4-sf-left">
        <MatchCard match={sf1} label="SF #1" onAssignSlot={onAssignSlot} />
      </div>

      <div className="bracket-node node-4-final">
        <MatchCard
          match={final}
          label="Final"
          variant="final"
          onAssignSlot={onAssignSlot}
        />
      </div>

      <div className="bracket-node node-4-sf-right">
        <MatchCard match={sf2} label="SF #2" onAssignSlot={onAssignSlot} />
      </div>
    </div>
  );
}

function BracketTwoTeams({
  data,
  onAssignSlot,
}: {
  data: TournamentBracketData;
  onAssignSlot?: (slot: BracketSlotPayload) => void;
}) {
  const final = getMatch(data, 1, 1);

  return (
    <div className="bracket-board bracket-board-2">
      <div className="bracket-node node-2-final">
        <MatchCard
          match={final}
          label="Final"
          variant="final"
          onAssignSlot={onAssignSlot}
        />
      </div>
    </div>
  );
}

function GenericBracket({
  data,
  onAssignSlot,
}: {
  data: TournamentBracketData;
  onAssignSlot?: (slot: BracketSlotPayload) => void;
}) {
  return (
    <div className="generic-bracket-grid">
      {data.rounds.map((round) => (
        <div key={round.round_index} className="generic-bracket-round">
          <div className="generic-round-header">
            <span>Round {round.round_index}</span>
            <h3>{round.round_name}</h3>
          </div>

          <div className="generic-round-matches">
            {round.matches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                label={`Match #${match.bracket_order}`}
                onAssignSlot={onAssignSlot}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function TournamentBracket({ data, onAssignSlot }: TournamentBracketProps) {
  const isTwoTeamBracket = data.template_id === "single-elimination-2";
  const isFourTeamBracket = data.template_id === "single-elimination-4";
  const isEightTeamBracket = data.template_id === "single-elimination-8";

  return (
    <section className="tournament-bracket-section">
      <div className="tournament-bracket-header">
        <div>
          <p className="tournament-bracket-kicker">Manual bracket setup</p>
          <h2>Турнирная сетка</h2>
          <span>
            {data.tournament_title} · {data.teams.length} команд ·{" "}
            {data.rounds.length} раунда · {data.template_id}
          </span>
        </div>
      </div>

      <div className="tournament-bracket-scroll">
        {isTwoTeamBracket && (
          <BracketTwoTeams data={data} onAssignSlot={onAssignSlot} />
        )}
        {isFourTeamBracket && (
          <BracketFourTeams data={data} onAssignSlot={onAssignSlot} />
        )}
        {isEightTeamBracket && (
          <BracketEightTeams data={data} onAssignSlot={onAssignSlot} />
        )}

        {!isTwoTeamBracket && !isFourTeamBracket && !isEightTeamBracket && (
          <GenericBracket data={data} onAssignSlot={onAssignSlot} />
        )}
      </div>
    </section>
  );
}

export default TournamentBracket;
