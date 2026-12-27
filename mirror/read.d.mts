// read.mjs の型。本体（TypeScript）から読むときに使う。中身を変えたら、ここも直す
export function openTags(code: string, file: string): { tag: string; start: number; nameEnd: number }[] | null;
export function elements(code: string, file: string): { tag: string; start: number; end: number; openEnd: number; closeStart: number | null }[] | null;
