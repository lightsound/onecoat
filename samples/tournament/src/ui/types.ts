/** 画面が受け取る、届くまでに変わる値。読み込み中・失敗・無い・切れたを、全部この1つで表す */
export type Arrival<T> = { is: "loading" } | { is: "failed" } | { is: "missing" } | { is: "ready"; value: T; lost: boolean };

/** データから届く形 */
export type Lang = "ja" | "en";
export type Phase = "before" | "running" | "finished";
export type MatchState = "waiting" | "ready" | "finished" | "cancelled" | "bye";
export type Side = "winners" | "losers" | "final";
export type Player = { id: string; name: string };
export type Match = {
  id: string; side: Side; round: number; order: number; state: MatchState;
  players: [Player | null, Player | null]; scores: [number, number] | null;
  winnerId: string | null; nextId: string | null;
};
export type Standing = { player: Player; rank: number; wins: number; losses: number };
export type Tournament = { slug: string; name: string; phase: Phase; matches: Match[]; players: Player[] };
