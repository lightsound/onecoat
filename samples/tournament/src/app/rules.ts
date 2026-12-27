import type { Match, Standing, Tournament } from "../ui/types";
import type { MatchCard, ReportInput, TournamentView } from "../ui/screens/Tournament/Tournament.types";
import { checkScore, type ScoreProblem } from "../../spacetimedb/format/result";
export const withAnswers = (t: Tournament, isHost: boolean): TournamentView => ({ ...t, standings: rank(t), matches: t.matches.map((m): MatchCard => ({ ...m, canReport: isHost && t.phase === "running" && m.state === "ready" })) });
export function checkReport(match: Match, input: ReportInput): ScoreProblem | null {
  return checkScore(input.scores, match.players[0]?.id === input.winnerId ? 0 : 1);
}
/** 勝ちが多い順、同じなら負けが少ない順 */
function rank(t: Tournament): Standing[] {
  const done = t.matches.filter((m) => m.state === "finished"), of = (id: string) => done.filter((m) => m.players.some((p) => p?.id === id));
  return t.players.map((player) => { const wins = of(player.id).filter((m) => m.winnerId === player.id).length; return { player, rank: 0, wins, losses: of(player.id).length - wins }; })
    .sort((a, b) => b.wins - a.wins || a.losses - b.losses).map((s, i) => ({ ...s, rank: i + 1 }));
}
