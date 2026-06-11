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