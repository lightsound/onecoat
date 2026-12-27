import { finish } from "../connection";
export async function writeResult(input: { matchId: string; winnerId: string; scores: [number, number] }): Promise<"ok" | "taken" | "offline"> {
  await new Promise((ok) => setTimeout(ok, 300));
  if (!navigator.onLine) return "offline";
  return finish(input.matchId, input.scores[0], input.scores[1], input.winnerId) ? "ok" : "taken";
}
