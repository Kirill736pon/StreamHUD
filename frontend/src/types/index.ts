export type TournamentStatus = "Live" | "Upcoming" | "Finished";

export type Tournament = {
  id: string;
  title: string;
  sport: string;
  season: string;
  stage: string;
  dateRange: string;
  teamsCount: number;
  matchesCount: number;
  status: TournamentStatus;
  accent: "cyan" | "orange" | "green";
};

export type MatchStatus = "Live" | "Scheduled" | "Finished";

export type Match = {
  id: string;
  tournamentId: string;
  stage: string;
  date: string;
  time: string;
  teamA: string;
  teamB: string;
  scoreA?: number;
  scoreB?: number;
  status: MatchStatus;
  column: "left" | "right";
};

export type PlayerProfile = {
  id: string;
  name: string;
  team: string;
  role: string;
  avatarLetter: string;
  matches: number;
  wins: number;
  winRate: number;
};

export type PlayerMatchHistory = {
  id: string;
  playerId: string;
  matchName: string;
  teams: string;
  score: string;
  result: "Победа" | "Поражение";
  date: string;
  tournament: string;
};