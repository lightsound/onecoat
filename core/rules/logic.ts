// 直しで「処理も変わった」とき、人に見せる文を作る（11番の「処理の差」、Q17: 戻さずに見せる）。
/** 処理の差の1つ。作るのは mirror/read.mjs の changes */
export type LogicChange = {
  readonly how: string;
  readonly where: string;
  readonly kind: string;
  readonly was?: string;
  readonly now?: string;
  readonly line: number;
};
const MOST = 3;
const LONG = 40;
const clip = (s: string): string => (s.length > LONG ? `${s.slice(0, LONG)}…` : s);
const quote = (s: string | undefined): string => (s === undefined ? "" : `「${clip(s)}」`);
/** どの要素の何か。文のように、要素に付かない物は空 */
const place = (c: LogicChange): string => (c.where === "" ? "" : `${c.where} の ${c.kind} `);
function one(c: LogicChange): string {
  const what = c.was !== undefined && c.now !== undefined ? `${quote(c.was)}を${quote(c.now)}に` : `${quote(c.was ?? c.now)}を`;
  return `${c.line}行目 ${place(c)}${what}${c.how}`;
}
/** 見せる文。差が無ければ null。多いときは、始めの3つと残りの数 */
export function logicNote(changes: readonly LogicChange[]): string | null {
  if (changes.length === 0) return null;
  const rest = changes.length > MOST ? `、ほか${changes.length - MOST}か所` : "";
  return `見た目だけでなく、処理も変わりました（${changes.length}か所）: ${changes.slice(0, MOST).map(one).join("、")}${rest}`;
}
