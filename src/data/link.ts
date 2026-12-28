import { Channel } from "mygo-runtime";
import type { Down, Run, Up } from "../../contract/page";
import { Copy } from "./copy";
import { Core } from "./mygo";
import { stream } from "./stream";
const seen = new Set<(all: Run[]) => void>();
/** ツールが書いたファイルの、今の指紋 */
export type Fresh = { file: string; print: string };
const codeSeen = new Set<(fresh: Fresh) => void>();
/** 確かめ用の窓への頼み。この道の画面を開いて、見た目を調べる */
export type Look = { n: number; path: string; want?: { file: string; print: string } };
const lookSeen = new Set<(looks: readonly Look[]) => void>();
// 頼まれて、まだ答えていない「調べて」（何枚かを同時に調べる）
let lookOpen: readonly Look[] = [];
const lookTell = (next: readonly Look[]) => {
  lookOpen = next;
  for (const tell of lookSeen) tell(next);
};
let checker = false;
let desk = false;
const post = (m: Up) => {
  if (page) void Core.up(page, JSON.stringify(m));
};
let page = 0;
const copy = new Copy(
  (m) => {
    if (page) void Core.up(page, JSON.stringify(m));
  },
  (all) => {
    for (const tell of seen) tell(all);
  },
);
function hear(line: string) {
  if (page) {
    const m = JSON.parse(line) as Down;
    if (m.t === "code") for (const tell of codeSeen) tell({ file: m.file, print: m.print });
    else if (m.t === "look") lookTell([...lookOpen, { n: m.n, path: m.path, ...(m.want ? { want: m.want } : {}) }]);
    else copy.hear(m);
    return;
  }
  page = Number(line);
  const join = () => {
    copy.join();
    // 確かめ用の窓は、つなぐたびに名乗り直す（本体が起こし直されても、また頼んでもらえるように）
    if (checker) post({ t: "checker" });
    if (desk) post({ t: "desk" });
  };
  join();
  setInterval(join, 1000);
}
export const open = () => Core.open(new Channel(hear));
export const readRuns = () =>
  stream<Run[], Run[]>(
    (tell) => {
      seen.add(tell);
      tell(copy.all());
      return () => seen.delete(tell);
    },
    (r) => r,
  );
/** ツールがファイルを書くたびに、そのファイルの今の指紋が届く */
export const readCode = () => {
  // 作業机として名乗る。本体は、書いたコードが枠に映ったかを、ここに聞く
  desk = true;
  post({ t: "desk" });
  return stream<Fresh, Fresh>(
    (tell) => {
      codeSeen.add(tell);
      return () => codeSeen.delete(tell);
    },
    (f) => f,
  );
};
/** 本体が知らせた指紋が、出している枠の何枚に映ったかを、本体へ返す */
export const writeShown = (fresh: { file: string; print: string }, of: number, ok: number) => {
  post({ t: "shown", file: fresh.file, print: fresh.print, of, ok });
};
/** この画面枠を、確かめ用の窓として名乗る。本体からの「調べて」が届くようになる。返すのは、まだ答えていない「調べて」の一覧 */
export const readLooks = () => {
  checker = true;
  post({ t: "checker" });
  return stream<readonly Look[], readonly Look[]>(
    (tell) => {
      lookSeen.add(tell);
      return () => lookSeen.delete(tell);
    },
    (l) => l,
  );
};
/** 調べた結果を、本体へ返す。答えた「調べて」は、一覧から外す */
export const writeLooked = (n: number, seen: { bad: readonly { revert: boolean; why: string }[]; files: readonly string[] } | string) => {
  post(typeof seen === "string" ? { t: "looked", n, bad: [], cannot: seen } : { t: "looked", n, bad: seen.bad, files: seen.files });
  lookTell(lookOpen.filter((l) => l.n !== n));
};
export const writeAsk = (text: string, at?: { file: string; line: number; path?: string; others?: readonly string[] }) => {
  copy.ask(text, at);
};
export const writeUndo = (id: string) => {
  copy.undo(id);
};
/** 動いている仕事を1つ止める（止めるボタンの窓から。外枠が本体へ直接言う） */
export const writeStop = (id: string) => Core.stop(id);
export const writeLink = (href: string) => Core.browse(href);
export const writeNote = (what: string) => Core.note(what);
