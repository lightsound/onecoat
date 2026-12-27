/** データから届く形 */
export type AskState = "thinking" | "checking" | "done" | "undone" | "failed";
export type Ask = { id: string; asked: string; state: AskState; said: string; screens: readonly string[] };
export type FileNode = { path: string; name: string; screens: readonly string[]; children?: readonly FileNode[] };
