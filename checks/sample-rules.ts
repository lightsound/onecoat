// 見本アプリの検査（samples/tournament/checks/rules.mjs）を、ツールの検査（checks/ui-rules.mjs）から作る。
// 同じ決まりが2か所にあるので、片方だけ直して食い違うのを防ぐ。違いは、下の DIFFERENCES に書いた所だけ。
// 作り直す: bun checks/sample-rules.ts（食い違いは checks/sample-rules.test.ts が止める）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
export const SOURCE = path.join(root, "checks", "ui-rules.mjs");
export const SAMPLE = path.join(root, "samples", "tournament", "checks", "rules.mjs");

/** ツールだけに要る所。見本アプリの写しでは、右の形に替える。左の文は、元にちょうど1回だけ出てくること */
export const DIFFERENCES: { why: string; from: string; to: string }[] = [
  {
    why: "頭の説明。写しであることと、直し方を書く",
    from: "// 決まり1つが、下の1つの塊。どの決まりにも checks/rules.test.ts に「止まる」「通る」のテストがある。\n",
    to: "// Onecoat の checks/ui-rules.mjs の写し（違いは checks/sample-rules.ts に書いた所だけ）。ここを直接は直さない。\n// 直すのは checks/ui-rules.mjs。そのあと bun checks/sample-rules.ts で作り直す。\n",
  },
  {
    why: "queueMicrotask は、ツールのキャンバスだけが使う",
    from: '..."queueMicrotask requestAnimationFrame cancelAnimationFrame".split(" "),',
    to: '..."requestAnimationFrame cancelAnimationFrame".split(" "),',
  },
  {
    why: "映す枠（<iframe>）を置けるのは、ツールの Frame.tsx だけ。映されるアプリには置かせない",
    from: '    // 映す枠の <iframe> は、この1ファイルだけ（2番、3番）\n    const frameFile = /\\/ui\\/parts\\/Frame\\.tsx$/.test(slashes(c.filename ?? ""));\n',
    to: "",
  },
  {
    why: "同じ（上の続き）",
    from: '        if (tag === "iframe" && frameFile) return;\n',
    to: "",
  },
];

/** 見本アプリの写しの、あるべき中身 */
export function sampleRules(source = fs.readFileSync(SOURCE, "utf8")): string {
  let text = source;
  for (const d of DIFFERENCES) {
    const found = text.split(d.from).length - 1;
    if (found !== 1) throw new Error(`見本アプリの検査を作れない。違いの元の文が ${found} 回出てくる（1回のはず）: ${d.why}`);
    text = text.replace(d.from, () => d.to);
  }
  return text;
}

if (import.meta.main) {
  fs.writeFileSync(SAMPLE, sampleRules());
  console.log(`作り直した: ${path.relative(root, SAMPLE)}`);
}
