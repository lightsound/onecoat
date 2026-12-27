/** データから届く形 */
export type AskState = "thinking" | "checking" | "done" | "undone" | "failed";
export type Ask = { id: string; asked: string; state: AskState; said: string; screens: readonly string[]; kept?: boolean; unlooked?: boolean };
/** 指している所。映したアプリの中のファイルと行 */
export type Target = { file: string; line: number };
export type FileNode = { path: string; name: string; screens: readonly string[]; children?: readonly FileNode[] };
