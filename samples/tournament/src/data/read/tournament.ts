import type { Match, Phase, Side, MatchState, Player, Tournament } from "../../ui/types";
import { subscribe, type Db } from "../connection";
import { stream } from "../stream";
const SIDES: Side[] = ["winners", "losers", "final"], STATES: MatchState[] = ["waiting", "ready", "finished", "cancelled", "bye"], PHASES: Phase[] = ["before", "running", "finished"];
function shape(slug: string, db: Db): Tournament {
  const player = (id: string | null): Player | null => (id ? { id, name: db.players[id] ?? id } : null);
  const matches = db.rows.map((r): Match => ({
    id: r.match_id, side: SIDES[r.bracket] ?? "final", round: r.round_no, order: r.slot, state: STATES[r.status] ?? "waiting",
    players: [player(r.p1), player(r.p2)], scores: r.status === 2 ? [r.s1, r.s2] : null, winnerId: r.winner, nextId: r.next,
  }));
  return { slug, name: db.title, phase: PHASES[db.phase] ?? "before", matches, players: Object.entries(db.players).map(([id, name]) => ({ id, name })) };
}
/** つなぎっぱなしで変わり続ける。無い大会は null */
export function readTournament(slug: string): AsyncIterable<Tournament | null> {
  if (slug === "broken") return (async function* () { throw new Error("offline"); })();
  if (slug !== "winter") return (async function* () { yield null; })();
  return stream(subscribe, (db: Db) => shape(slug, db));
}
export async function readIsHost(_slug: string): Promise<boolean> { return true; }
