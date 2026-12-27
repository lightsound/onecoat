import type { Run } from "../../contract/page";
import type { Ask } from "../ui/types";
const made = new WeakMap<Run, Ask>();
/** 同じ記録からは、同じ物を返す（変わっていない行を、画面が作り直さないように） */
export const toAsk = (r: Run): Ask => {
  const had = made.get(r);
  if (had) return had;
  const ask: Ask = { id: r.id, asked: r.asked, state: r.state, said: r.said, screens: r.screens };
  made.set(r, ask);
  return ask;
};
