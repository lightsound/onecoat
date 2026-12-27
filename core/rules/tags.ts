// 名札（13番）。AIに見せるコードの1行ごとに「Button154」のような名前を付ける。判断だけで、コードは読まない（要素の場所はもらう）
/** コードを読む所（Yuku）が返す、要素1つの場所。ファイルの先頭からの文字数 */
export type ElementAt = { tag: string; start: number; end: number; openEnd: number; closeStart: number | null };
/** 名札が指す範囲。行の番号は1から。openLast は始まりのタグの最後の行、close は閉じるタグの行（無ければ null） */
export type Span = { first: number; last: number; openFirst: number; openLast: number; close: number | null };
export type Labels = { names: readonly string[]; spans: ReadonlyMap<string, Span>; view: string };
const LETTERS = ["", "a", "b", "c"];
/** 文字の場所を、行の番号（1から）と、その行の中の場所に直す */
function lineOf(starts: readonly number[], at: number): { line: number; column: number } {
  let line = 0;
  while (line + 1 < starts.length && (starts[line + 1] ?? 0) <= at) line += 1;
  return { line: line + 1, column: at - (starts[line] ?? 0) };
}
/** 行の先頭で始まり、行の最後で終わる要素だけを、始まりの行ごとに集める（1行の途中にある要素は、名札で指せない） */
function wholeLineElements(lines: readonly string[], elements: readonly ElementAt[]): Map<number, { tag: string; span: Span }> {
  const starts: number[] = [];
  let at = 0;
  for (const l of lines) {
    starts.push(at);
    at += l.length + 1;
  }
  const found = new Map<number, { tag: string; span: Span }>();
  for (const e of elements) {
    const from = lineOf(starts, e.start);
    const to = lineOf(starts, e.end);
    const before = (lines[from.line - 1] ?? "").slice(0, from.column);
    const after = (lines[to.line - 1] ?? "").slice(to.column);
    if (before.trim() !== "" || after.trim() !== "") continue;
    // 同じ行で始まる要素が2つあるなら、外側（先に始まるほう）を使う
    if (found.has(from.line)) continue;
    const close = e.closeStart === null ? null : lineOf(starts, e.closeStart).line;
    found.set(from.line, {
      tag: e.tag,
      span: { first: from.line, last: to.line, openFirst: from.line, openLast: lineOf(starts, Math.max(e.start, e.openEnd - 1)).line, close },
    });
  }
  return found;
}
/**
 * 全部の行に名札を付ける。要素の行は「種類＋行の番号」、ほかの行は「最初の言葉＋行の番号」。
 * 前の3行に同じ言葉があれば、区別の1文字を足す（AIが番号を1つ2つ間違えたとき、別の行に当たらないように）。
 * 空の行と、閉じるタグだけの行には付けない。
 */
export function label(code: string, elements: readonly ElementAt[]): Labels {
  const lines = code.split("\n");
  const whole = wholeLineElements(
    lines,
    [...elements].sort((a, b) => a.start - b.start),
  );
  const words: (string | null)[] = [];
  const letters: string[] = [];
  const names: string[] = [];
  const spans = new Map<string, Span>();
  lines.forEach((text, i) => {
    const element = whole.get(i + 1);
    const closing = !element && /^\s*<\//.test(text);
    const word = text.trim() === "" || closing ? null : (element?.tag ?? text.match(/[-\w$]+/)?.[0] ?? "line");
    words.push(word);
    if (word === null) {
      letters.push("");
      names.push("");
      return;
    }
    const near = [1, 2, 3].filter((d) => words[i - d] === word).map((d) => letters[i - d]);
    const letter = LETTERS.find((c) => !near.includes(c)) ?? "";
    letters.push(letter);
    const name = `${word}${i + 1}${letter}`;
    names.push(name);
    spans.set(name, element?.span ?? { first: i + 1, last: i + 1, openFirst: i + 1, openLast: i + 1, close: null });
  });
  return { names, spans, view: lines.map((l, i) => `${names[i] ?? ""}|${l}`).join("\n") };
}
