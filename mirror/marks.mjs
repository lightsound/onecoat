// 押した要素からコードの行を探すための印（6番）。画面に出る要素（div や button）に、
// 「どのファイルの、何行目の、何文字目か」を data-onecoat-src として外から差す。相手のリポジトリには書かない。
// 手本は reference/code-reading/plug.mjs（読む道具は、手本のOxcではなく、決まりどおりYuku）。
// 書き換えは、元の文字に印を足すだけ（21番）。読めないコードには何もしない（Viteがいつもの間違いを出す）。
import MagicString from "magic-string";
import path from "node:path";
import { openTags } from "./read.mjs";

export const MARK = "data-onecoat-src";

/** 文字の場所から「行:文字目」（どちらも1から）を答える関数を作る */
const lineColOf = (code) => {
  const starts = [0];
  for (let i = 0; i < code.length; i++) if (code.charCodeAt(i) === 10) starts.push(i + 1);
  return (p) => {
    let a = 0;
    let b = starts.length - 1;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (starts[m] <= p) a = m;
      else b = m - 1;
    }
    return `${a + 1}:${p - starts[a] + 1}`;
  };
};

/**
 * 印を足したコードを返す。足す所が無い、または読めないときは null。
 * @param {string} code
 * @param {string} name 印に書くファイルの名前（相手のリポジトリからの道）
 */
export function mark(code, name) {
  const tags = openTags(code, name);
  if (!tags) return null;
  const dom = tags.filter((t) => /^[a-z]/.test(t.tag));
  if (dom.length === 0) return null;
  const at = lineColOf(code);
  const ms = new MagicString(code);
  for (const t of dom) ms.appendLeft(t.nameEnd, ` ${MARK}="${name}:${at(t.start)}"`);
  return { code: ms.toString(), map: ms.generateMap({ hires: true }) };
}

/**
 * Viteに差す部品。相手のリポジトリの中の .tsx / .jsx だけに印を足す。
 * @param {string} root 相手のリポジトリ（本当の場所）
 */
export function marks(root) {
  return {
    name: "onecoat-marks",
    enforce: "pre",
    transform: {
      order: "pre",
      handler(code, id) {
        const file = id.split("?")[0];
        if (!/\.[tj]sx$/.test(file) || !path.isAbsolute(file)) return;
        const name = path.relative(root, file).split(path.sep).join("/");
        if (name.startsWith("..") || name.includes("node_modules")) return;
        return mark(code, name) ?? undefined;
      },
    },
  };
}
