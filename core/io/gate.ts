// ファイルを書く門（14番、15番）。映すアプリのファイルを変えるのは、ここだけ。
// 途中で割り込まれないよう、待たない普通の同期のコードで書く（docs/code-rules.md）。Effectは使わない。
// 考え方は reference/messaging/kernel-b/kernel.ts の cas、look、settle。
/** ファイルの置き場。tmp は、入れ替え用の一時ファイルの名前（相手のリポジトリの外、同じディスクの上に置く） */
export interface Files {
  /** 無ければ null */
  read(file: string): string | null;
  readTmp(tmp: string): string | null;
  /** 一時ファイルを書いて、確実に残す。null は「ファイルが無い」を表す */
  putTmp(tmp: string, content: string | null): void;
  /** ファイルと一時ファイルを、一瞬で入れ替える。途中の姿は、だれにも見えない */
  exchange(file: string, tmp: string): void;
  removeTmp(tmp: string): void;
  /** 残っている一時ファイルの名前（落ちたあとの片づけに使う） */
  listTmps(): string[];
}
/** ok = 変えた / no = 触っていない（人の保存が先だった）/ mixed = 割り込んだ人の保存と、こちらの直しが入り混じったかもしれない */
export type Swapped = "ok" | "no" | "mixed";
/**
 * file の中身が from のときだけ、to にする。人の保存が割り込んだら、必ず人の側を残す。
 * ok のとき、tmp には元の中身（from）が残る。落ちたあとに「入れ替えたか」を決める証拠になる。
 */
export function swap(files: Files, file: string, from: string | null, to: string | null, tmp: string): Swapped {
  if (files.read(file) !== from) return "no";
  files.putTmp(tmp, to);
  files.exchange(file, tmp);
  return settleSwap(files, file, from, to, tmp);
}
/** 入れ替えた直後に、押し出した中身を見る。知らない中身なら、読んでから入れ替えるまでの間に人が保存した。人の一番新しい物が表に残るまで戻す */
function settleSwap(files: Files, file: string, from: string | null, to: string | null, tmp: string): Swapped {
  let out = files.readTmp(tmp);
  if (out === from) return "ok";
  let mine = to;
  let mixed = false;
  for (;;) {
    // もう人が、さらに上書きした。人の物が表にあるので、触らない
    if (files.read(file) !== mine) return "mixed";
    files.exchange(file, tmp);
    const back = files.readTmp(tmp);
    if (back === mine) return mixed ? "mixed" : "no";
    // 戻す間にも保存された。もう一度
    mixed = true;
    mine = out;
    out = back;
  }
}
/** entered = 直しが入っている（戻すなら戻す物がある）/ not = 入っていない / unsure = どちらが新しいか決められない。kept は、捨てずに人に見せる中身 */
export type Left = { is: "entered" } | { is: "not" } | { is: "unsure"; kept: string };
/**
 * 落ちたあと、残っていた一時ファイルから、from を to に入れ替え終えていたかを決める。
 * 落ちる前の swap と同じ file、from、to、tmp を渡す。
 */
export function afterCrash(files: Files, file: string, from: string | null, to: string | null, tmp: string): Left {
  const left = files.readTmp(tmp);
  // 新しく作ったファイルは、証拠が残らない。今あるなら「入った」とみなす
  if (left === null && from === null) return files.read(file) !== null ? { is: "entered" } : { is: "not" };
  // 入れ替える前（一時ファイルに to がある、または何も無い）
  if (left === null || left === to) return { is: "not" };
  // 入れ替えたあと（押し出した元の中身が残っている）
  if (left === from) return { is: "entered" };
  // 人の保存が挟まっていた。表がこちらの直しなら、人の物を表に戻す
  if (files.read(file) === to) return settleSwap(files, file, from, to, tmp) === "no" ? { is: "not" } : { is: "entered" };
  return { is: "unsure", kept: left };
}
