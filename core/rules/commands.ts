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
    let m = l.match(/^FILE\s+(\S+)/);
    if (m) {
      file = m[1];
      continue;
    }
    m = l.match(/^SET (\S+) `(.*?)` => `(.*)`$/);
    if (m) {
      out.push({ op: "SET", file: target(), at: m[1] ?? "", old: m[2] ?? "", neu: m[3] ?? "" });
      continue;
    }
    m = l.match(/^CUT (\S+)(?: TO (\S+))?$/);
    if (m) {
      out.push({ op: "CUT", file: target(), at: m[1] ?? "", ...(m[2] ? { last: m[2] } : {}) });
      continue;
    }
    m = l.match(/^UNWRAP (\S+)$/);
    if (m) {
      out.push({ op: "UNWRAP", file: target(), at: m[1] ?? "" });
      continue;
    }
    m = l.match(/^PUT (\S+)(?: TO (\S+))?$/);
    if (m) {
      const end = blockEnd(i);
      out.push({ op: "PUT", file: target(), at: m[1] ?? "", ...(m[2] ? { last: m[2] } : {}), lines: lines.slice(i + 1, end) });
      i = end;
      continue;
    }
    m = l.match(/^ADD (BEFORE|AFTER|FIRST|LAST) (\S+)$/);
    if (m) {
      const end = blockEnd(i);
      out.push({ op: "ADD", file: target(), where: asWhere(m[1]), at: m[2] ?? "", lines: lines.slice(i + 1, end) });
      i = end;
      continue;
    }
    m = l.match(/^MOVE (\S+)(?: TO (\S+))? (BEFORE|AFTER|FIRST|LAST) (\S+)$/);
    if (m) {
      out.push({ op: "MOVE", file: target(), at: m[1] ?? "", ...(m[2] ? { last: m[2] } : {}), where: asWhere(m[3]), to: m[4] ?? "" });
      continue;
    }
    m = l.match(/^WRAP (\S+?)(?: TO (\S+))? IN `(<[^`]*>)`$/);
    if (m) {
      out.push({ op: "WRAP", file: target(), at: m[1] ?? "", last: m[2] ?? m[1] ?? "", tag: m[3] ?? "" });
      continue;
    }
    refuse(`読めない行: ${l.slice(0, 80)}`);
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
function applyToFile(code: string, commands: readonly Command[], elements: readonly ElementAt[]): string {
  const lines = code.split("\n");
  const { spans } = label(code, elements);
  const one = (name: string): Span => spans.get(name) ?? refuse(`その名札はない: ${name}`);
  /** 名札1つ、または「ここからここまで」の範囲 */
  const range = (name: string, last?: string): Span => {
    const from = one(name);
    if (!last || last === name) return from;
    const to = one(last);
    if (to.last < from.first) refuse(`順番が逆: ${name} と ${last}`);
    return { first: from.first, last: to.last, openFirst: from.openFirst, openLast: from.openLast, close: null };
  };
  const text = new Map(lines.map((l, i) => [i + 1, l]));
  const before: Slots = new Map();
  const after: Slots = new Map();
  const dead = new Set<number>();
  const moved: Span[] = [];
  const push = (slots: Slots, line: number, pieces: readonly Piece[]) => slots.set(line, [...(slots.get(line) ?? []), ...pieces]);
  /** 「前、後ろ、中の最初、中の最後」を、差し込む行に直す */
  const spot = (where: Where, name: string): { slots: Slots; line: number } => {
    const e = one(name);
    if (where === "BEFORE") return { slots: before, line: e.first };
    if (where === "AFTER") return { slots: after, line: e.last };
    if (e.close === null || e.close === e.openFirst) return refuse(`中に入れられない: ${name}`);
    return where === "FIRST" ? { slots: after, line: e.openLast } : { slots: before, line: e.close };
  };
  // 文字の入れ替えは、先に全部当てる
  for (const c of commands) {
    if (c.op !== "SET") continue;
    const e = one(c.at);
    const hits: number[] = [];
    for (let i = e.openFirst; i <= e.openLast; i++) if (c.old !== "" && (text.get(i) ?? "").includes(c.old)) hits.push(i);
    const line = hits[0];
    if (hits.length !== 1 || line === undefined || (text.get(line) ?? "").split(c.old).length !== 2) return refuse(`${c.at} の中で一致が1つではない: ${c.old}`);
    text.set(
      line,
      (text.get(line) ?? "").replace(c.old, () => c.neu),
    );
  }
  // 消す、書き換える範囲の中を、別の命令が触っていたら、ぶつかったと断る
  for (const c of commands) {
    if (c.op !== "CUT" && c.op !== "PUT") continue;
    const e = range(c.at, c.last);
    for (const q of commands) {
      if (q === c) continue;
      const touched = [q.at, "last" in q ? q.last : undefined, "to" in q ? q.to : undefined];
      for (const name of touched) {
        if (!name) continue;
        const x = one(name);
        const same = x.first === e.first && x.last === e.last;
        if (x.first >= e.first && x.last <= e.last && !(q.op === "ADD" && same)) refuse(`ぶつかる: ${c.at} と ${name}`);
      }
    }
  }
  for (const c of commands) {
    if (c.op === "CUT" || c.op === "PUT") {
      const e = range(c.at, c.last);
      for (let i = e.first; i <= e.last; i++) dead.add(i);
      if (c.op === "PUT") push(before, e.first, c.lines);
    }
    if (c.op === "UNWRAP") {
      const e = one(c.at);
      if (e.close === null) return refuse(`外せない: ${c.at}`);
      for (let i = e.openFirst; i <= e.openLast; i++) dead.add(i);
      for (let i = e.close; i <= e.last; i++) dead.add(i);
    }
    if (c.op === "ADD") {
      const to = spot(c.where, c.at);
      push(to.slots, to.line, c.lines);
    }
    if (c.op === "WRAP") {
      const first = one(c.at);
      const last = one(c.last);
      if (last.last < first.first) return refuse(`順番が逆: ${c.at} と ${c.last}`);
      const name = c.tag.match(/^<([\w.]+)/)?.[1] ?? refuse(`包むタグが読めない: ${c.tag}`);
      push(before, first.first, [c.tag]);
      push(after, last.last, [`</${name}>`]);
    }
    if (c.op === "MOVE") {
      const e = range(c.at, c.last);
      const to = spot(c.where, c.to);
      if (to.line > e.first && to.line < e.last) return refuse(`自分の中へは動かせない: ${c.at}`);
      moved.push(e);
      push(to.slots, to.line, [{ moved: e }]);
    }
  }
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
      const gone = moved.find((e) => e !== carried && e.first === i && e.last <= last);
      if (!(carried && i === first)) write(before.get(i));
      if (gone) {
        i = gone.last;
        write(after.get(i));
        continue;
      }
      if (!dead.has(i)) out.push(text.get(i) ?? "");
      if (!(carried && i === last)) write(after.get(i));
    }
  };
  emit(1, lines.length);
  return out.join("\n");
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
