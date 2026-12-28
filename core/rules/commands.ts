// 短い命令（13番）。AIは「どこを、どう変えるか」だけを返し、ここがコードに当てる。判断だけで、ファイルは読み書きしない。
// 名札は、AIに見せた時のコードの物。全部の命令を、その1つの版に対してまとめて当てる。1つでも当てられなければ、何も変えない。
import { label, type ElementAt, type Span } from "./tags";
export type Where = "BEFORE" | "AFTER" | "FIRST" | "LAST";
export type Command =
  | { op: "SET"; file: string; at: string; old: string; neu: string }
  | { op: "PUT"; file: string; at: string; last?: string; lines: readonly string[] }
  | { op: "CUT"; file: string; at: string; last?: string }
  | { op: "UNWRAP"; file: string; at: string }
  | { op: "ADD"; file: string; at: string; where: Where; lines: readonly string[] }
  | { op: "MOVE"; file: string; at: string; last?: string; where: Where; to: string }
  | { op: "WRAP"; file: string; at: string; last: string; tag: string };
export type Parsed = { ok: true; commands: Command[] } | { ok: false; why: string };
export type Applied = { ok: true; files: Record<string, string> } | { ok: false; why: string };
/** 当てられない理由。この中だけで投げ、外へは値（ok: false）で返す */
class Refused extends Error {}
const refuse = (why: string): never => {
  throw new Refused(why);
};
const asWhere = (w: string | undefined): Where => (w === "BEFORE" || w === "AFTER" || w === "FIRST" || w === "LAST" ? w : refuse(`場所の言葉が違う: ${w}`));
/** 1行で終わる命令。合った形（m）から、命令を作る */
const ONE_LINE: readonly { form: RegExp; make: (m: RegExpMatchArray, file: string) => Command }[] = [
  { form: /^SET (\S+) `(.*?)` => `(.*)`$/, make: (m, file) => ({ op: "SET", file, at: m[1] ?? "", old: m[2] ?? "", neu: m[3] ?? "" }) },
  { form: /^CUT (\S+)(?: TO (\S+))?$/, make: (m, file) => ({ op: "CUT", file, at: m[1] ?? "", ...(m[2] ? { last: m[2] } : {}) }) },
  { form: /^UNWRAP (\S+)$/, make: (m, file) => ({ op: "UNWRAP", file, at: m[1] ?? "" }) },
  {
    form: /^MOVE (\S+)(?: TO (\S+))? (BEFORE|AFTER|FIRST|LAST) (\S+)$/,
    make: (m, file) => ({ op: "MOVE", file, at: m[1] ?? "", ...(m[2] ? { last: m[2] } : {}), where: asWhere(m[3]), to: m[4] ?? "" }),
  },
  { form: /^WRAP (\S+?)(?: TO (\S+))? IN `(<[^`]*>)`$/, make: (m, file) => ({ op: "WRAP", file, at: m[1] ?? "", last: m[2] ?? m[1] ?? "", tag: m[3] ?? "" }) },
];
/** 下に中身の行が続き、END で終わる命令 */
const BLOCK: readonly { form: RegExp; make: (m: RegExpMatchArray, file: string, lines: readonly string[]) => Command }[] = [
  { form: /^PUT (\S+)(?: TO (\S+))?$/, make: (m, file, lines) => ({ op: "PUT", file, at: m[1] ?? "", ...(m[2] ? { last: m[2] } : {}), lines }) },
  { form: /^ADD (BEFORE|AFTER|FIRST|LAST) (\S+)$/, make: (m, file, lines) => ({ op: "ADD", file, where: asWhere(m[1]), at: m[2] ?? "", lines }) },
];
type Fit<F> = { form: F; m: RegExpMatchArray };
/** 形の一覧から、この行に合う最初の物を探す */
const fit = <F extends { form: RegExp }>(forms: readonly F[], line: string): Fit<F> | null => {
  for (const form of forms) {
    const m = line.match(form.form);
    if (m) return { form, m };
  }
  return null;
};
/** 1行が、どの形の命令かを決める。どれでもなければ断る */
function kindOf(l: string): { file: string | undefined } | { one: Fit<(typeof ONE_LINE)[number]> } | { block: Fit<(typeof BLOCK)[number]> } {
  const named = l.match(/^FILE\s+(\S+)/);
  if (named) return { file: named[1] };
  const one = fit(ONE_LINE, l);
  if (one) return { one };
  const block = fit(BLOCK, l);
  return block ? { block } : refuse(`読めない行: ${l.slice(0, 80)}`);
}
function parseAll(text: string): Command[] {
  const out: Command[] = [];
  const lines = text.split("\n");
  let file: string | undefined;
  const target = () => file ?? refuse("FILE が先にない");
  const blockEnd = (from: number) => {
    const end = lines.findIndex((x, k) => k > from && x.trim() === "END");
    return end < 0 ? refuse("END がない") : end;
  };
  for (let i = 0; i < lines.length; i++) {
    const l = (lines[i] ?? "").trimEnd();
    if (l.trim() === "") continue;
    const kind = kindOf(l);
    if ("file" in kind) file = kind.file;
    else if ("one" in kind) out.push(kind.one.form.make(kind.one.m, target()));
    else {
      const end = blockEnd(i);
      out.push(kind.block.form.make(kind.block.m, target(), lines.slice(i + 1, end)));
      i = end;
    }
  }
  return out;
}
/** AIの返事（命令の文）を読む。1行でも読めなければ、全部を断る */
export function parse(text: string): Parsed {
  try {
    return { ok: true, commands: parseAll(text) };
  } catch (why) {
    if (why instanceof Refused) return { ok: false, why: why.message };
    throw why;
  }
}
/** 動かす先に差し込む物。文字の行か、動かしてきた範囲 */
type Piece = string | { moved: Span };
type Slots = Map<number, Piece[]>;
/** 1つのファイルへの直しの下書き。命令を順に書き込み、最後にまとめて文字にする */
type Draft = {
  /** 行の番号（1から） → 今の文字 */
  text: Map<number, string>;
  count: number;
  /** その行の前、後ろに差し込む物 */
  before: Slots;
  after: Slots;
  /** 消す行 */
  dead: Set<number>;
  /** よそへ動かす範囲 */
  moved: Span[];
  one: (name: string) => Span;
};
function draftOf(code: string, elements: readonly ElementAt[]): Draft {
  const lines = code.split("\n");
  const { spans } = label(code, elements);
  return {
    text: new Map(lines.map((l, i) => [i + 1, l])),
    count: lines.length,
    before: new Map(),
    after: new Map(),
    dead: new Set(),
    moved: [],
    one: (name) => spans.get(name) ?? refuse(`その名札はない: ${name}`),
  };
}
const push = (slots: Slots, line: number, pieces: readonly Piece[]) => slots.set(line, [...(slots.get(line) ?? []), ...pieces]);
const kill = (d: Draft, first: number, last: number) => {
  for (let i = first; i <= last; i++) d.dead.add(i);
};
/** 名札1つ、または「ここからここまで」の範囲 */
function range(d: Draft, name: string, last?: string): Span {
  const from = d.one(name);
  if (!last || last === name) return from;
  const to = d.one(last);
  if (to.last < from.first) refuse(`順番が逆: ${name} と ${last}`);
  return { first: from.first, last: to.last, openFirst: from.openFirst, openLast: from.openLast, close: null };
}
/** 「前、後ろ、中の最初、中の最後」を、差し込む行に直す */
function spot(d: Draft, where: Where, name: string): { slots: Slots; line: number } {
  const e = d.one(name);
  if (where === "BEFORE") return { slots: d.before, line: e.first };
  if (where === "AFTER") return { slots: d.after, line: e.last };
  if (e.close === null || e.close === e.openFirst) return refuse(`中に入れられない: ${name}`);
  return where === "FIRST" ? { slots: d.after, line: e.openLast } : { slots: d.before, line: e.close };
}
/** 文字の入れ替え。始まりのタグの中で、ちょうど1か所だけ合うときに入れ替える */
function setText(d: Draft, c: Extract<Command, { op: "SET" }>): void {
  const e = d.one(c.at);
  const at = (i: number) => d.text.get(i) ?? "";
  const hits: number[] = [];
  for (let i = e.openFirst; i <= e.openLast; i++) if (c.old !== "" && at(i).includes(c.old)) hits.push(i);
  const line = hits[0];
  if (hits.length !== 1 || line === undefined || at(line).split(c.old).length !== 2) return refuse(`${c.at} の中で一致が1つではない: ${c.old}`);
  d.text.set(
    line,
    at(line).replace(c.old, () => c.neu),
  );
}
/** 命令が指している名札（どこを、どこまで、どこへ） */
const touched = (q: Command): string[] => [q.at, "last" in q ? (q.last ?? "") : "", "to" in q ? q.to : ""].filter((name) => name !== "");
/** 消す、書き換える範囲（c）の中を、別の命令が触っていたら、ぶつかったと断る */
function refuseClash(d: Draft, c: Extract<Command, { op: "CUT" | "PUT" }>, commands: readonly Command[]): void {
  const e = range(d, c.at, c.last);
  for (const q of commands) {
    if (q === c) continue;
    for (const name of touched(q)) {
      const x = d.one(name);
      const same = x.first === e.first && x.last === e.last;
      if (x.first >= e.first && x.last <= e.last && !(q.op === "ADD" && same)) refuse(`ぶつかる: ${c.at} と ${name}`);
    }
  }
}
function unwrap(d: Draft, c: Extract<Command, { op: "UNWRAP" }>): void {
  const e = d.one(c.at);
  if (e.close === null) return refuse(`外せない: ${c.at}`);
  kill(d, e.openFirst, e.openLast);
  kill(d, e.close, e.last);
}
function wrap(d: Draft, c: Extract<Command, { op: "WRAP" }>): void {
  const first = d.one(c.at);
  const last = d.one(c.last);
  if (last.last < first.first) return refuse(`順番が逆: ${c.at} と ${c.last}`);
  const name = c.tag.match(/^<([\w.]+)/)?.[1] ?? refuse(`包むタグが読めない: ${c.tag}`);
  push(d.before, first.first, [c.tag]);
  push(d.after, last.last, [`</${name}>`]);
}
function move(d: Draft, c: Extract<Command, { op: "MOVE" }>): void {
  const e = range(d, c.at, c.last);
  const to = spot(d, c.where, c.to);
  if (to.line > e.first && to.line < e.last) return refuse(`自分の中へは動かせない: ${c.at}`);
  d.moved.push(e);
  push(to.slots, to.line, [{ moved: e }]);
}
/** 形を変える命令を1つ、下書きに書き込む（文字の入れ替え SET は、先に済ませてある） */
function place(d: Draft, c: Command): void {
  switch (c.op) {
    case "SET":
      return;
    case "CUT":
    case "PUT": {
      const e = range(d, c.at, c.last);
      kill(d, e.first, e.last);
      if (c.op === "PUT") push(d.before, e.first, c.lines);
      return;
    }
    case "UNWRAP":
      return unwrap(d, c);
    case "ADD": {
      const to = spot(d, c.where, c.at);
      push(to.slots, to.line, c.lines);
      return;
    }
    case "WRAP":
      return wrap(d, c);
    case "MOVE":
      return move(d, c);
  }
}
/** 下書きを、文字にする */
function render(d: Draft): string {
  const out: string[] = [];
  const write = (pieces: readonly Piece[] | undefined) => {
    for (const p of pieces ?? []) {
      if (typeof p === "string") out.push(p);
      else emit(p.moved.first, p.moved.last, p.moved);
    }
  };
  /** first から last までの行を出す。carried は、今まさに動かした先で出している範囲（その両端の差し込みは、元の場所に残す） */
  const emit = (first: number, last: number, carried?: Span) => {
    for (let i = first; i <= last; i++) {
      const gone = d.moved.find((e) => e !== carried && e.first === i && e.last <= last);
      if (!(carried && i === first)) write(d.before.get(i));
      if (gone) {
        i = gone.last;
        write(d.after.get(i));
        continue;
      }
      if (!d.dead.has(i)) out.push(d.text.get(i) ?? "");
      if (!(carried && i === last)) write(d.after.get(i));
    }
  };
  emit(1, d.count);
  return out.join("\n");
}
function applyToFile(code: string, commands: readonly Command[], elements: readonly ElementAt[]): string {
  const d = draftOf(code, elements);
  // 文字の入れ替えは、先に全部当てる
  for (const c of commands) if (c.op === "SET") setText(d, c);
  for (const c of commands) if (c.op === "CUT" || c.op === "PUT") refuseClash(d, c, commands);
  for (const c of commands) place(d, c);
  return render(d);
}
/**
 * 命令を、ファイルの中身に当てる。files は、名札を付けた時と同じ中身。elementsOf は、そのファイルの要素の場所（読めなければ null）。
 * 返すのは、変わったファイルを入れ替えた新しい一覧。1つでも当てられなければ ok: false で、何も変えない。
 */
export function apply(
  commands: readonly Command[],
  files: Readonly<Record<string, string>>,
  elementsOf: (file: string, code: string) => readonly ElementAt[] | null,
): Applied {
  try {
    const next: Record<string, string> = { ...files };
    for (const file of new Set(commands.map((c) => c.file))) {
      const code = files[file] ?? refuse(`ファイルがない: ${file}`);
      const elements = elementsOf(file, code) ?? refuse(`コードを読めない: ${file}`);
      next[file] = applyToFile(
        code,
        commands.filter((c) => c.file === file),
        elements,
      );
    }
    return { ok: true, files: next };
  } catch (why) {
    if (why instanceof Refused) return { ok: false, why: why.message };
    throw why;
  }
}
