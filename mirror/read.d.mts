// read.mjs の型。本体（TypeScript）から読むときに使う。中身を変えたら、ここも直す
export function openTags(code: string, file: string): { tag: string; start: number; nameEnd: number }[] | null;
export function elements(code: string, file: string): { tag: string; start: number; end: number; openEnd: number; closeStart: number | null }[] | null;
/** 処理の差。was は前、now は後の書き方。line は、消した・変えた・入れ替えた物は前のコードの行、足した物は後のコードの行 */
export function changes(
  before: string,
  after: string,
  file: string,
): { how: "変えた" | "消した" | "足した" | "入れ替えた"; where: string; kind: string; was?: string; now?: string; line: number }[] | null;
