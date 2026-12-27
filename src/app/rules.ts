import type { Run } from "../../contract/page";
import type { Ask } from "../ui/types";
/** 枠の住所。枠ごとに名前を変える（同じ住所の画面どうしは、1枚が固まると一緒に固まる） */
export const frameUrl = (m: { port: number; secret: string } | null, id: string): string | null =>
  m && m.port > 0 && /^[a-z0-9]{1,20}$/.test(id) ? `http://${id}-${m.secret}.localhost:${m.port}/` : null;
const made = new WeakMap<Run, Ask>();
/** 同じ記録からは、同じ物を返す（変わっていない行を、画面が作り直さないように） */
export const toAsk = (r: Run): Ask => {
  const had = made.get(r);
  if (had) return had;
  const ask: Ask = { id: r.id, asked: r.asked, state: r.state, said: r.said, screens: r.screens };
  made.set(r, ask);
  return ask;
};
