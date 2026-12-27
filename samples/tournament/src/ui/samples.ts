import type { Match, Player, Standing, Tournament } from "./types";
const names = ["ミナト", "Rosa", "カイ", "ひより", "Theo", "そら", "Noor", "蓮"];
export const players: Player[] = names.map((name, i) => ({ id: `p${i + 1}`, name }));
const p = (n: number) => players[n - 1] ?? null;
const m = (id: string, side: Match["side"], round: number, order: number, nextId: string | null, a = 0, b = 0, rest: Partial<Match> = {}): Match =>
  ({ id, side, round, order, nextId, state: "waiting", players: [p(a), p(b)], scores: null, winnerId: null, ...rest });
export const matches: Match[] = [
  m("w1", "winners", 1, 0, "w5", 1, 2, { state: "finished", scores: [3, 1], winnerId: "p1" }),
  m("w2", "winners", 1, 1, "w5", 3, 4, { state: "finished", scores: [0, 3], winnerId: "p4" }),
  m("w3", "winners", 1, 2, "w6", 5, 6, { state: "cancelled" }),
  m("w4", "winners", 1, 3, "w6", 7, 0, { state: "bye", winnerId: "p7" }),
  m("w5", "winners", 2, 0, "w7", 1, 4, { state: "ready" }),
  m("w6", "winners", 2, 1, "w7", 0, 7),
  m("w7", "winners", 3, 0, "f1"),
  m("l1", "losers", 1, 0, "l3", 2, 3, { state: "ready" }),
  m("l2", "losers", 1, 1, "l3"),
  m("l3", "losers", 2, 0, "f1"),
  m("f1", "final", 1, 0, null),
];
export const standings: Standing[] = players.slice(0, 4).map((player, i) => ({ player, rank: i + 1, wins: 3 - i, losses: i }));
export const tournament: Tournament = { slug: "winter", name: "冬の大会", phase: "running", matches, players };
