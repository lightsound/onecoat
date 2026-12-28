// 「直す」の頼みで、指した部品のまわりを集める（19番: 画面のコード、指した部品が使われている数、画面の仕様、その場所の最近の記録）。判断だけで、ファイルは読まない。
/** 前にその場所へ頼んだこと。result は、その頼みがどう終わったか */
export type Recent = { readonly asked: string; readonly result: string };
/** AIが「見たい」と名指ししたファイル。code が null なら、見せられなかった（無い、大きい、読ませない種類） */
export type Wanted = { readonly file: string; readonly code: string | null };
/** 指した部品のまわり。users は、その部品を使っているファイル。screen は、そのうちAIに見せる1つ（直さない）。spec は、仕様の文。wanted は、AIが名指しした物（19番の「足りないとき」） */
export type Around = {
  readonly users: readonly string[];
  readonly screen: { readonly file: string; readonly code: string } | null;
  readonly spec: { readonly file: string; readonly text: string } | null;
  readonly recent: readonly Recent[];
  readonly wanted: readonly Wanted[];
};
/** 何も集められなかったとき */
export const NOTHING: Around = { users: [], screen: null, spec: null, recent: [], wanted: [] };
/** 見せるコードと仕様の長さの上限（行）。多すぎると遅くなる（19番の理由） */
const SCREEN_LINES = 300;
const SPEC_LINES = 60;
/** AIが名指しできるファイルの数（1回の頼みで） */
const WANT_MOST = 3;
/** 名指しされても見せないファイル: リポジトリの外、点で始まる名前（.env など）、コードや文ではない種類 */
const SHOWABLE = /\.(tsx|ts|jsx|js|css|md|json)$/;
/** AIが名指しした道のうち、見せてよい物。同じ道は1回、WANT_MOST 個まで */
export function wantable(paths: readonly string[]): string[] {
  const ok = (p: string) =>
    SHOWABLE.test(p) && !p.startsWith("/") && !p.split("/").some((part) => part === ".." || part.startsWith(".") || part === "node_modules");
  return [...new Set(paths.map((p) => p.trim()))].filter(ok).slice(0, WANT_MOST);
}
const QUOTED = /(?:from\s*|import\s*\(\s*|import\s+)["']([^"']+)["']/g;
const EXT = /\.(tsx|ts|jsx|js)$/;
/** フォルダーの道と、そこからの相対の道を、1つの道にする */
function join(dir: string, rel: string): string {
  const out: string[] = dir === "" ? [] : dir.split("/");
  for (const part of rel.split("/")) {
    if (part === "..") out.pop();
    else if (part !== "." && part !== "") out.push(part);
  }
  return out.join("/");
}
/** ファイルの道から、拡張子と、最後の /index を取る（import の書き方をそろえるため） */
const bare = (file: string) => file.replace(EXT, "").replace(/\/index$/, "");
/** code が読み込んでいる、同じリポジトリの中のファイル（拡張子なしの道） */
function importsOf(file: string, code: string): string[] {
  const dir = file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "";
  return [...code.matchAll(QUOTED)].flatMap((m) => (m[1]?.startsWith(".") ? [bare(join(dir, m[1]))] : []));
}
/** file を読み込んでいるファイル。名前の順 */
export function usersOf(file: string, codes: ReadonlyMap<string, string>): string[] {
  const want = bare(file);
  return [...codes]
    .filter(([other, code]) => other !== file && importsOf(other, code).includes(want))
    .map(([other]) => other)
    .toSorted();
}
/** 画面らしいファイルを先にする（道に screens、pages、routes が入っている物） */
const screenFirst = (a: string, b: string) => Number(/(screens|pages|routes)\//.test(b)) - Number(/(screens|pages|routes)\//.test(a));
const head = (text: string, lines: number) => text.split("\n").slice(0, lines).join("\n");
/**
 * 指した部品のまわりを集める。codes は、相手のリポジトリのコード（道と中身）。specs は、仕様の文のファイル（道と中身。コードの隣の .md。17番）。
 * 仕様は、指したファイルの隣、無ければ、見せる画面の隣の物。
 */
export function around(file: string, codes: ReadonlyMap<string, string>, specs: ReadonlyMap<string, string>, recent: readonly Recent[]): Around {
  const users = usersOf(file, codes);
  const first = users.toSorted(screenFirst)[0];
  const code = first === undefined ? undefined : codes.get(first);
  const screen = first === undefined || code === undefined ? null : { file: first, code: head(code, SCREEN_LINES) };
  const specFile = [file, ...(first === undefined ? [] : [first])].map((f) => f.replace(EXT, ".md")).find((f) => specs.has(f));
  const spec = specFile === undefined ? null : { file: specFile, text: head(specs.get(specFile) ?? "", SPEC_LINES) };
  return { users, screen, spec, recent, wanted: [] };
}
/** まわりを、AIに見せる文にする。何も無ければ、空の文 */
export function aroundText(a: Around): string {
  const parts = [
    a.users.length === 0
      ? ""
      : `This file is used in ${a.users.length} other file(s): ${a.users.slice(0, 8).join(", ")}${a.users.length > 8 ? ", …" : ""}. Your edit changes all of them.`,
    a.screen === null ? "" : `--- ${a.screen.file} (uses the file above; for context only, do not edit it)\n${a.screen.code}`,
    a.spec === null ? "" : `--- ${a.spec.file} (what this screen must do, one sentence per line; keep every sentence true)\n${a.spec.text}`,
    a.recent.length === 0 ? "" : `Earlier requests at this file, oldest first:\n${a.recent.map((r) => `- ${r.asked} (${r.result})`).join("\n")}`,
    ...a.wanted.map((w) =>
      w.code === null
        ? `--- ${w.file} (you asked for it, but it cannot be shown)`
        : `--- ${w.file} (you asked for it; for context only, do not edit it)\n${head(w.code, SCREEN_LINES)}`,
    ),
  ];
  return parts.filter((p) => p !== "").join("\n\n");
}
