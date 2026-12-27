import { dlopen, FFIType as T } from "bun:ffi";
import { openSync, writeSync, fsyncSync, closeSync, readFileSync, rmSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto"; import { join } from "node:path";
import type { Fs } from "./kernel";
export const hash = (c: string | null) => c === null ? "none" : createHash("sha1").update(c).digest("hex").slice(0, 16);
const mac = process.platform === "darwin";
const lib = mac ? dlopen("libSystem.dylib", { renamex_np: { args: [T.cstring, T.cstring, T.u32], returns: T.i32 } })
  : dlopen("libc.so.6", { renameat2: { args: [T.i32, T.cstring, T.i32, T.cstring, T.u32], returns: T.i32 } });
const c = (s: string) => Buffer.from(s + "\0");
const ren = (a: string, b: string, swap: boolean): boolean => (mac ? (lib.symbols as any).renamex_np(c(a), c(b), swap ? 2 : 4) : (lib.symbols as any).renameat2(-100, c(a), -100, c(b), swap ? 2 : 1)) === 0;
export function realFs(root: string, fsync = true): Fs {
  const T = join(root, ".git", "tool-tmp"); mkdirSync(T, { recursive: true });       // 同じディスクの上、Viteの見張りの外
  const p = (f: string) => f.includes("~") ? join(T, encodeURIComponent(f)) : join(root, f);
  return {
    read: f => { try { return readFileSync(p(f), "utf8"); } catch (e: any) { if (e.code === "ENOENT") return null; throw e; } },
    put: (t, s) => { if (s === null) { rmSync(p(t), { force: true }); return; } const fd = openSync(p(t), "w"); writeSync(fd, s); if (fsync) fsyncSync(fd); closeSync(fd); },
    exchange: (f, t) => {
      if (ren(p(t), p(f), true)) return;                 // 両方ある → 一瞬で入れ替え
      if (existsSync(p(t)) ? ren(p(t), p(f), false) : ren(p(f), p(t), false)) return; // 片方だけ → 相手が居ない時だけ移す
      if (!ren(p(t), p(f), true)) throw new Error("入れ替えられない " + f);
    },
    rm: t => rmSync(p(t), { force: true }),
    tmps: () => readdirSync(T).map(decodeURIComponent),
  };
}
