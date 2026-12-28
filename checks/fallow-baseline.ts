// Fallowの「古い借り」の控え（checks/fallow/）を、今のコードから作り直す。直して指摘が減ったときに動かす: bun checks/fallow-baseline.ts
// 控えは減らすだけ。mainより増えると、全部の確かめ（checks/tasks.ts の fallow）が落ちる。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const save = (analysis: "health" | "duplication") => {
  const file = path.join(root, "checks", "fallow", `${analysis}.json`);
  // 指摘が残っていると fallow は失敗の印で終わるが、控えは書く。だから、終わり方は見ずに、書けたかを見る
  fs.rmSync(file, { force: true });
  Bun.spawnSync([path.join(root, "node_modules/.bin/fallow"), analysis, "--no-baseline", "--save-baseline", file, "--quiet"], { cwd: root });
  if (!fs.existsSync(file)) throw new Error(`控えを書けなかった: ${file}`);
  return file;
};
save("duplication");
// 「直すとよさそうな所」（target_keys）は、指摘ではなく助言で、読み込みが1つ増えるだけで入れ替わる。
// 控えに入れると、関係のないPRが「控えが増えた」で落ちるので、空にする
// （数字の書き方を変えると fallow が「設定が違う控え」とみなすので、読み直して書かず、文字のまま置き換える）
const health = save("health");
const text = fs.readFileSync(health, "utf8");
const emptied = text.replace(/"target_keys": \[[^\]]*\]/, '"target_keys": []');
if (!emptied.includes('"target_keys": []')) throw new Error(`控えの形が変わった（target_keys が無い）: ${health}`);
fs.writeFileSync(health, emptied);
console.log("控えを作り直した: checks/fallow/health.json、checks/fallow/duplication.json");
