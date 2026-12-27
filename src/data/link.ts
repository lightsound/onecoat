import { Channel } from "mygo-runtime";
import type { Down, Run } from "../../contract/page";
import { Copy } from "./copy";
import { Core } from "./mygo";
import { stream } from "./stream";
const seen = new Set<(all: Run[]) => void>();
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
    copy.hear(JSON.parse(line) as Down);
    return;
  }
  page = Number(line);
  copy.join();
  setInterval(() => copy.join(), 1000);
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
export const writeAsk = (text: string, at?: { file: string; line: number }) => {
  copy.ask(text, at);
};
export const writeUndo = (id: string) => {
  copy.undo(id);
};
/** 動いている仕事を1つ止める（止めるボタンの窓から。外枠が本体へ直接言う） */
export const writeStop = (id: string) => Core.stop(id);
export const writeLink = (href: string) => Core.browse(href);
export const writeNote = (what: string) => Core.note(what);
