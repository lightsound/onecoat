// 門（gate.ts）が使う、本物のディスクの上のファイル置き場。
// 2つのファイルを一瞬で入れ替える命令は、Macは renamex_np、Linuxは renameat2（どちらもOSの物を直接呼ぶ）。
import { dlopen, FFIType } from "bun:ffi";
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import type { Files } from "./gate";
const mac = process.platform === "darwin";
const text = (s: string) => Buffer.from(`${s}\0`);
/** a を b へ。swap なら入れ替え、そうでなければ「b が無いときだけ」移す。できたら true */
const rename: (a: string, b: string, swap: boolean) => boolean = (() => {
  if (mac) {
    const lib = dlopen("libSystem.dylib", { renamex_np: { args: [FFIType.cstring, FFIType.cstring, FFIType.u32], returns: FFIType.i32 } });
    // 2 = RENAME_SWAP、4 = RENAME_EXCL
    return (a, b, swap) => lib.symbols.renamex_np(text(a), text(b), swap ? 2 : 4) === 0;
  }
  const lib = dlopen("libc.so.6", { renameat2: { args: [FFIType.i32, FFIType.cstring, FFIType.i32, FFIType.cstring, FFIType.u32], returns: FFIType.i32 } });
  // -100 = AT_FDCWD、2 = RENAME_EXCHANGE、1 = RENAME_NOREPLACE
  return (a, b, swap) => lib.symbols.renameat2(-100, text(a), -100, text(b), swap ? 2 : 1) === 0;
})();
const readOrNull = (path: string): string | null => {
  try {
    return readFileSync(path, "utf8");
  } catch (why) {
    if (why instanceof Error && "code" in why && why.code === "ENOENT") return null;
    throw why;
  }
};
/**
 * root は映すアプリのリポジトリ。tmpDir は一時ファイルの置き場で、root の外、同じディスクの上に置く
 * （相手の .git は変えない。相手のVite+の見張りにも入れない。14番）。
 */
export function diskFiles(root: string, tmpDir: string): Files {
  const base = resolve(root);
  if (resolve(tmpDir) === base || resolve(tmpDir).startsWith(base + sep)) throw new Error("一時ファイルは、相手のリポジトリの外に置く");
  mkdirSync(tmpDir, { recursive: true });
  /** リポジトリの外を指す道は断る */
  const inRoot = (file: string) => {
    const path = resolve(base, file);
    if (!path.startsWith(base + sep)) throw new Error(`リポジトリの外は書かない: ${file}`);
    return path;
  };
  const inTmp = (tmp: string) => join(tmpDir, encodeURIComponent(tmp));
  return {
    read: (file) => readOrNull(inRoot(file)),
    readTmp: (tmp) => readOrNull(inTmp(tmp)),
    putTmp: (tmp, content) => {
      if (content === null) {
        rmSync(inTmp(tmp), { force: true });
        return;
      }
      const fd = openSync(inTmp(tmp), "w");
      try {
        writeSync(fd, content);
        // 電源が切れても残るように、ディスクまで書かせる
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
    },
    exchange: (file, tmp) => {
      const f = inRoot(file);
      const t = inTmp(tmp);
      // 両方ある → 一瞬で入れ替える
      if (rename(t, f, true)) return;
      // 片方だけ → 相手が居ないときだけ移す（新しく作る、または消す）
      mkdirSync(dirname(f), { recursive: true });
      if (existsSync(t) ? rename(t, f, false) : rename(f, t, false)) return;
      // その間にだれかが作った → もう一度だけ入れ替える
      if (!rename(t, f, true)) throw new Error(`入れ替えられない: ${file}`);
    },
    removeTmp: (tmp) => rmSync(inTmp(tmp), { force: true }),
    listTmps: () => readdirSync(tmpDir).map(decodeURIComponent),
  };
}
/**
 * 一時ファイルの置き場を選ぶ（Q29の答え）。ふだんは own（Onecoatの自分の置き場）。
 * 入れ替えは同じディスクの上でしかできないので、相手のリポジトリが別のディスクにあるときだけ、リポジトリの隣の隠しフォルダーにする。
 */
export function tmpPlace(own: string, root: string): string {
  mkdirSync(own, { recursive: true });
  return statSync(own).dev === statSync(root).dev ? own : join(dirname(resolve(root)), ".onecoat-tmp");
}
