// デザインを替える（ツール側の道具の見本）。画面のコードには触らない
import fs from "node:fs"; import { readIcons, usage } from "./use.mjs"; const R = "/tmp/w/ic2/node_modules/@iconify-json/";
const load = (s) => { const j = JSON.parse(fs.readFileSync(`${R}${s}/icons.json`, "utf8")); return new Set([...Object.keys(j.icons), ...Object.keys(j.aliases ?? {})]); };
/** 替える前の見積もり。draft はAIの下書き。sureでない物は人に聞く */
export const plan = (current, set, suffix, draft, answers = {}) => { const have = load(set), from = readIcons(current), used = usage("src/ui/screens", new Set(Object.keys(from))); const rows = Object.entries(from).map(([name, now]) => { const d = draft[name] ?? { pick: null, sure: false, others: [] }; const said = answers[name]; const pick = said ?? (d.sure ? d.pick : null); const ok = pick && have.has(pick + suffix); return { name, now, state: ok ? "swap" : d.pick ? "ask" : "none", to: ok ? { set, icon: pick + suffix } : now, hint: [d.pick, ...(d.others ?? [])].filter(Boolean).filter((x) => have.has(x + suffix)).map((x) => `${set}--${x}${suffix}`), places: used[name] ?? [] }; }); return { set, rows }; };
/** icons.ts を書く。替えられない所は今の絵のまま残る。だから集まりの名前が違う行＝足りない所 */
export const write = (p, theme, dir = "src/ui/design") => { fs.writeFileSync(`${dir}/icons.ts`, `/** 画面で使う絵の名前と、いまの絵。デザインを替えるときは、このファイルと theme.css だけが替わる */\nexport const icons = {\n${p.rows.map((r) => `  ${r.name}: "icon-[${r.to.set}--${r.to.icon}]",`).join("\n")}\n} as const;\n`); fs.copyFileSync(theme, `${dir}/theme.css`); };
/** 別の集まりの絵が残っている名前。ほかに記録は要らない */
export const left = (set, dir = "src/ui/design") => Object.entries(readIcons(`${dir}/icons.ts`)).filter(([, v]) => v.set !== set).map(([k]) => k);
/** キャンバスで、足りない所に印を付ける。アプリのコードには入れない */
export const mark = (names) => names.length ? `${names.map((n) => `[data-icon="${n}"]`).join(",")}{outline:2px dashed #ff2d87;outline-offset:3px;border-radius:4px;position:relative}${names.map((n) => `[data-icon="${n}"]::after`).join(",")}{content:"!";position:absolute;top:-11px;right:-11px;width:14px;height:14px;border-radius:7px;background:#ff2d87;color:#fff;font:700 10px/14px sans-serif;text-align:center}` : "";
