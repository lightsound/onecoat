// 画面と本体が話す言葉はこれで全部。答え専用の便りは無い（答えも「番号つきの状態」で届く）。
export const BUILD = "b1";
export type RunState =
  | "thinking" | "applying" | "reverting"            // 途中
  | "done" | "stopped" | "interrupted" | "conflict"  // 終わり
  | "kept";                                          // 取り消したいが人の変更が重なっていて残した
export type Row =
  | { k: string; v: number; t: "run"; state: RunState; files: Record<string, string> } // file -> 直した後の指紋
  | { k: string; v: number; t: "file"; hash: string; shown: boolean };                 // いまの指紋と「映った」の裏づけ
export type Up =
  | { t: "have"; build: string; db: string; v: number; n: number; frames: Record<string, string>; ts?: number }
  | { t: "start"; id: string; file: string; files?: string[] }
  | { t: "undo"; id: string; target: string }
  | { t: "cancel"; id: string };                      // 止める＝元に戻す（同じ命令）
export type Down =
  | { t: "rows"; build: string; db: string; from: number; to: number; rows: Row[] }
  | { t: "live"; id: string; text: string };          // 途中経過。捨ててもよい
const str = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length < 4096;
export function checkUp(m: any): m is Up {
  if (!m || typeof m !== "object") return false;
  if (m.t === "have") return str(m.build) && typeof m.db === "string" && Number.isSafeInteger(m.v) && Number.isSafeInteger(m.n)
    && !!m.frames && typeof m.frames === "object" && Object.values(m.frames).every(str);
  if (m.t === "start") return str(m.id) && str(m.file) && (m.files === undefined || (Array.isArray(m.files) && m.files.every(str)));
  if (m.t === "undo") return str(m.id) && str(m.target);
  if (m.t === "cancel") return str(m.id);
  return false;
}
