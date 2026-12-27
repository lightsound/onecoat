// 渡す中身を組み立てる
import fs from "node:fs"; import { label } from "./nm.mjs";
export const rd = (f) => fs.readFileSync(f, "utf8").trimEnd();
export const SCR = "ui/screens/Reserve/Reserve.tsx", FAV = "ui/screens/Favorites/Favorites.tsx", CSS = "ui/theme.css";
export const partFiles = fs.readdirSync("ui/parts").map((f) => "ui/parts/" + f);
export const all = Object.fromEntries([SCR, FAV, CSS, ...partFiles].map((f) => [f, rd(f)]));
export const view = (f) => `--- ${f}\n${label(all[f], /tsx$/.test(f)).view}`;
export const spec = `予約画面の仕様
- 予約の取り消しは、泊まる日の前日の18時まで無料。それを過ぎると宿泊料の半額、当日は全額がかかる。
- 日付を選ぶまで、予約ボタンは押せない。
- 人数は部屋の定員まで。子どもも1名と数える。
- 食物アレルギーへの対応は、3日前までに申し出てもらう。
- 金額はすべて税とサービス料を含む。`;
export const history = `この画面への最近の頼みごと（新しい順）
- 21:40 aside の合計の金額: 「もっと大きく」 → Price の size を md から lg に変えた（今もそのまま）
- 21:32 「プランを選ぶ」の見出し: 「上の余白を広く」 → 取り消した`;
export const rules = `You write UI code for a product built with SolidJS 2.0, TypeScript and Tailwind 4.
Rules
- The screen is UI only: ready values come in as props, intent goes out through optional on… callbacks. Local open/closed state is allowed (createSignal from "solid-js").
- Screens only use layout classes (grid, flex, spacing, breakpoints). Colours, radius, shadows and text looks live in the parts and in ui/theme.css.
- Never destructure props. Use class, <For>, <Show>.
- Change only what was asked. Visible text is Japanese.
Parts, all from "@ui": Badge{tone,children} Button{variant:primary|secondary|ghost,size:md|lg,busy,disabled,onClick} Calendar{value,onChange} Card{selected} Divider{} Field{label,hint} Heading{level:1|2|3,id} Photo{src,alt,ratio:wide|square|tall} Price{value,size:md|lg} Skeleton{class} Stepper{value,min,max,onChange} Text{size:sm|md|lg,tone:muted,weight:bold} Textarea{value,rows,onInput} Icon{name:chevron-left|chevron-down|check}`;
export const CMD = fs.readFileSync("/mnt/project-files/edit-format-check/prompts/nm.md", "utf8").match(/How files are shown:[\s\S]*?Never rewrite code that stays the same\./)[0];
export const ASK = `ASK \`question\`   use it alone, instead of any edit, when you cannot tell what the user wants: the request could mean clearly different results, or it does not fit the place they pointed at and no single other place is obviously meant. One short question in Japanese that a word can answer. Do not ask about details you can sensibly choose yourself (how much larger, which spacing step).`;
export const NEED = `NEED <name>       use it alone, instead of any edit, when the answer depends on something listed under "Available but not shown". The tool will show it and ask you again. Never guess what those contain; do not ask for them when you can do the request without them.`;
// 指した所を含むまとまりだけを開き、ほかは骨組みだけにする
export function region(f, name) {
  const code = all[f], L = code.split("\n"), { els, names } = label(code), E = [...els].filter(([, e]) => !e.line).map(([k, e]) => ({ k, ...e }));
  const me = els.get(name); const up = E.filter((e) => e.a <= me.a && e.b >= me.b).sort((x, y) => y.a - x.a || x.b - y.b);
  const root = up.find((e) => /^(section|aside|header)\d/.test(e.k)) ?? up.find((e) => /^div\d/.test(e.k) && L[e.a - 1].includes("fixed")) ?? up[0];
  const depth = (e) => E.filter((x) => x.a <= e.a && x.b >= e.b && x !== e).length; const out = []; let i = 1; const type = L.findIndex((l) => l === "};") + 1;
  while (i <= L.length) {
    const e = E.find((x) => x.a === i && x.k === names[i - 1]);
    if (e && !(i >= root.a && i <= root.b) && e.b > e.a && !(e.a <= root.a && e.b >= root.b) && depth(e) >= 2) { out.push(`${names[i - 1]}|${L[i - 1]} … ${e.b - e.a} lines hidden …`); i = e.b + 1; continue; }
    out.push(`${names[i - 1]}|${L[i - 1]}`); i++;
  }
  return `--- ${f} (parts of it are hidden; every name shown can be used)\n${out.join("\n")}`;
}
