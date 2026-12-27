import { makeWindow } from "../kit/window";
export type Book = { id: string; title: string; author: string; status: "free" | "reading" | "late" | "posted" | "returned" };
export interface Api { books(): Promise<Book[]>; book(id: string): Promise<Book>; borrow(id: string): Promise<"ok" | "taken">; giveBack(id: string): Promise<"ok"> }
export const { api, onChange, connect, changed } = makeWindow<Api>();
