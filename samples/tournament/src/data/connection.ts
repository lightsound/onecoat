// 題材用の作り物の接続。本番なら SpacetimeDB の購読に置き換わる
export type MatchRow = { match_id: string; bracket: number; round_no: number; slot: number; status: number; p1: string | null; p2: string | null; s1: number; s2: number; winner: string | null; next: string | null };
export type Db = { title: string; phase: number; players: Record<string, string>; rows: MatchRow[] };
const row = (match_id: string, bracket: number, round_no: number, slot: number, next: string | null, p1: string | null = null, p2: string | null = null, status = 0): MatchRow =>
  ({ match_id, bracket, round_no, slot, status, p1, p2, s1: 0, s2: 0, winner: null, next });
const db: Db = {
  title: "冬の大会", phase: 1,
  players: { a: "ミナト", b: "Rosa", c: "カイ", d: "ひより", e: "Theo", f: "そら", g: "Noor", h: "とてもとても長い名前を付けたプレーヤーさん2026冬" },
  rows: [row("w1", 0, 1, 0, "w5", "a", "b", 1), row("w2", 0, 1, 1, "w5", "c", "d", 1), row("w3", 0, 1, 2, "w6", "e", "f", 1), row("w4", 0, 1, 3, "w6", "g", "h", 1),
    row("w5", 0, 2, 0, "w7"), row("w6", 0, 2, 1, "w7"), row("w7", 0, 3, 0, "f1"), row("l1", 1, 1, 0, "l3"), row("l2", 1, 1, 1, "l3"), row("l3", 1, 2, 0, "f1"), row("f1", 2, 1, 0, null)],
};
const listeners = new Set<() => void>();
export function finish(id: string, s1: number, s2: number, winner: string): boolean {
  const m = db.rows.find((r) => r.match_id === id);
  if (!m || m.status !== 1) return false;
  Object.assign(m, { s1, s2, winner, status: 2 });
  const to = db.rows.find((r) => r.match_id === m.next);
  if (to) { if (m.slot % 2 === 0) to.p1 = winner; else to.p2 = winner; if (to.p1 && to.p2) to.status = 1; }
  if (!to) db.phase = 2;
  listeners.forEach((f) => f());
  return true;
}
export function subscribe(next: (db: Db) => void): () => void {
  const push = () => next(structuredClone(db));
  const first = setTimeout(push, 400); listeners.add(push);
  const timer = setInterval(() => { const m = db.rows.find((r) => r.status === 1); if (m?.p1) finish(m.match_id, 2, 1, m.p1); }, 12000);
  return () => { clearTimeout(first); clearInterval(timer); listeners.delete(push); };
}
