import type { Side } from "../../types";
import type { MatchCard } from "./Tournament.types";
export const BOX = { width: 208, height: 84, gapX: 44, gapY: 16, title: 28 };
export type Placed = { match: MatchCard; x: number; y: number };
export type Layout = { width: number; height: number; boxes: Placed[]; lines: string[] };
/** 1つの側（勝者側など）の箱の位置と線。いちばん試合の多い回戦の高さに、ほかの回戦を等間隔に置く */
export function layoutSide(all: MatchCard[], side: Side): Layout {
  const mine = all.filter((m) => m.side === side);
  const rounds = [...new Set(mine.map((m) => m.round))].sort((a, b) => a - b);
  const most = Math.max(1, ...rounds.map((r) => mine.filter((m) => m.round === r).length));
  const step = BOX.height + BOX.gapY, column = BOX.width + BOX.gapX, body = most * step;
  const boxes = mine.map((match) => {
    const count = mine.filter((m) => m.round === match.round).length;
    return { match, x: rounds.indexOf(match.round) * column, y: BOX.title + ((match.order + 0.5) * body) / count - BOX.height / 2 };
  });
  const lines = boxes.flatMap((from) => {
    const to = boxes.find((b) => b.match.id === from.match.nextId);
    if (!to) return [];
    const y1 = from.y + BOX.height / 2, y2 = to.y + BOX.height / 2, x1 = from.x + BOX.width, mid = x1 + BOX.gapX / 2;
    return [`M${x1} ${y1}H${mid}V${y2}H${to.x}`];
  });
  return { width: Math.max(1, rounds.length) * column - BOX.gapX, height: BOX.title + body, boxes, lines };
}
export const percent = (n: number) => `${Math.round(n * 100)}%`;
