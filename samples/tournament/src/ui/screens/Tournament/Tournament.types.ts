import type { Arrival, Lang, Match, Standing, Tournament } from "../../types";
export type Props = {
  lang: Lang; tournament: Arrival<TournamentView>; report: Report | null;
  onRetry: () => void; onReportOpen: (matchId: string) => void; onReportClose: () => void; onReportSend: (input: ReportInput) => void;
};
/** 処理が答えを足した形 */
export type MatchCard = Match & { canReport: boolean };
export type TournamentView = Omit<Tournament, "matches"> & { matches: MatchCard[]; standings: Standing[] };
/** 点数の小窓。idle 以外の文字は、画面が文に直す */
export type ReportStatus = "idle" | "sending" | "tie" | "winnerLower" | "taken" | "offline";
export type Report = { match: MatchCard; status: ReportStatus };
export type ReportInput = { matchId: string; winnerId: string | null; scores: [number, number] };
