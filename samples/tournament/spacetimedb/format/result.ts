/** サーバーとブラウザの両方で使う、点数の決まり */
export type ScoreProblem = "tie" | "winnerLower";
export function checkScore(scores: readonly [number, number], winner: 0 | 1): ScoreProblem | null {
  if (scores[0] === scores[1]) return "tie";
  return scores[winner] > scores[winner === 0 ? 1 : 0] ? null : "winnerLower";
}
