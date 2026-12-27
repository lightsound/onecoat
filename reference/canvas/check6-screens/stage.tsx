// 1枚の画面を描く舞台。キャンバスの本物の枠と、撮影用の窓の両方で使う。中の画面だけを差し替える
import { createComponent, createMemo, Errored, flush, Loading } from "solid-js";
import { render } from "@solidjs/web";

export type Job = { i: number; entry: string; scene: number; seed: number; spoil?: string; yen?: string };
const root = document.getElementById("root")!, css = document.getElementById("css")!;
let dispose: (() => void) | undefined, sheet = "";
const supply = (value: unknown, wait?: string) => wait === "loading" ? new Promise(() => {}) : wait === "failed" ? Promise.reject(new Error("シナリオで失敗させています")) : value;

// 実行時の設定。使ったかどうかも覚えておき、答え合わせに使う
let yen = "¥", used = false, spoiled: { what: string; at: number[] } | undefined;
(globalThis as any).app = { get yen() { used = true; return yen; } };

/** 画面を差し替えて、配置の計算まで終わらせる */
export async function show(j: Job) {
  const m = await import(j.entry);
  yen = j.yen || "¥"; used = false; spoiled = undefined;
  dispose?.(); root.textContent = "";
  if (sheet !== m.css) css.textContent = sheet = m.css;
  const story = m.cases[j.scene](j.seed);
  dispose = render(() => {
    const values = new Map(Object.keys(story.args).map((k) => [k, createMemo(() => supply(story.args[k], story.wait?.[k]))]));
    const props = new Proxy({}, { get: (_, k) => values.get(k as string)?.(), has: (_, k) => values.has(k as string) });
    return <Errored fallback={(e: any) => <pre>{String(e()?.message ?? e())}</pre>}><Loading>{createComponent(m.default, props)}</Loading></Errored>;
  }, root);
  flush();
  if (story.wait) { await tick(); await tick(); flush(); }   // 読込中と失敗の表示に切り替わるまで
  void document.body.offsetHeight;
  if (j.spoil) { const h = document.documentElement.classList; h.add("touch"); spoiled = spoil(j.spoil); h.remove("touch"); void document.body.offsetHeight; }
}

// ---- 部品の場所と、はみ出した文字を調べる ----
type Box = { l: number; t: number; r: number; b: number };
const cut = (a: Box, b: Box): Box => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) });
const ownText = (e: Element) => { let s = ""; for (const n of e.childNodes) if (n.nodeType === 3) s += n.nodeValue; return s.trim(); };
const K = 0.6, frame: Box = { l: 0, t: 0, r: 1200, b: 800 };
/** 見えている部品の四角を {名前の表, [名前の番号, x, y, 幅, 高さ, 中に別の部品がなければ1, 外側の部品の番号, 画面での元の位置と大きさ（半画素単位）]の並び} で返す。大きさは、くらべる画像（720×480）に合わせる */
export function facts() {
  const names: string[] = [], at = new Map<string, number>(), marks: number[] = [], over: { k: string; t: string; b: number[] }[] = [];
  const small = (c: Box) => [Math.round(c.l * K), Math.round(c.t * K), Math.round((c.r - c.l) * K), Math.round((c.b - c.t) * K)];
  const walk = (e: Element, clip: Box, owner: string, up: number) => {
    const f = e.getAttribute("data-f"), r = e.getBoundingClientRect(), me: Box = { l: r.left, t: r.top, r: r.right, b: r.bottom }, seen = cut(me, clip);
    if (f) owner = f;
    const visible = seen.r - seen.l > 0.5 && seen.b - seen.t > 0.5;
    if (f && visible) {
      // 途中で切れて見えているものは、形が違って見えるので、別の名前で数える
      const whole = me.r - me.l - (seen.r - seen.l) < 1 && me.b - me.t - (seen.b - seen.t) < 1, k = `${f}|${e.getAttribute("class") ?? ""}${whole ? "" : "|cut"}`; let n = at.get(k); if (n === undefined) { at.set(k, n = names.length); names.push(k); }
      marks.push(n, ...small(seen), e.querySelector("[data-f]") && !(e instanceof SVGElement) ? 0 : 1, up, ...[me.l, me.t, me.r - me.l, me.b - me.t].map((v) => Math.round(v * 2)));
      up = marks.length / 11 - 1;
    }
    if (e instanceof SVGElement) return;
    const h = e as HTMLElement, text = visible ? ownText(e) : "";
    if (visible && h.clientWidth && (h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 1) && e.children.length < 3) over.push({ k: owner, t: (e.textContent ?? "").slice(0, 24), b: small(seen) });
    else if (text && (me.r > 1201 || me.b > 801) && clip === frame) over.push({ k: owner, t: text.slice(0, 24), b: small(seen) });
    if (!e.children.length) return;
    const s = getComputedStyle(e), inner = s.overflowX !== "visible" || s.overflowY !== "visible" ? cut(clip, me) : clip;
    for (const c of e.children) walk(c, inner, owner, up);
  };
  for (const c of root.children) walk(c, frame, "", -1);
  return { names, marks, over, used, spoiled };
}

// ---- わざと崩す（答えが分かっている崩れを入れて、見つけられるかを試すため） ----
/** what は「種類:番号」。番号で、どの要素を崩すかが決まる */
function spoil(what: string) {
  const [kind, no] = what.split(":") as [string, string]; let seed = +no! + 1;
  const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) r();
  const shown = (e: Element) => { const b = e.getBoundingClientRect(); if (b.width < 14 || b.height < 12 || b.left < 0 || b.top < 0 || b.right > 1200 || b.bottom > 800) return false; const h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!h && (e === h || e.contains(h)); };
  const all = [...root.querySelectorAll<HTMLElement>("[data-f]")].filter((e) => !e.parentElement?.closest("svg") && shown(e));
  const is = (...f: string[]) => all.filter((e) => f.includes(e.dataset.f ?? e.getAttribute("data-f")!)), texts = all.filter((e) => ownText(e).length > 1);
  const pick = (l: HTMLElement[]) => l[Math.floor(r() * l.length)];
  const leaf = is("ui/Text", "ui/Button", "ui/Badge", "ui/IconButton", "ui/Icon", "ui/Cover", "ui/Avatar").filter((e) => e.getAttribute("data-f") !== "ui/Text" || texts.includes(e));
  const long = texts.filter((e) => ownText(e).length >= 4);
  const lists: Record<string, HTMLElement[]> = { long, wrap: long, tint: texts, bold: texts, size: texts, gone: leaf, shift: leaf, shift1: leaf, lap: leaf, dim: is("ui/Button", "ui/Badge", "ui/Cover", "ui/Avatar") };
  const e = pick(lists[kind]!); if (!e) return undefined;
  const b = e.getBoundingClientRect(), st = e.style, name = `${e.getAttribute("data-f")!.split("/")[1]}${ownText(e) ? `「${ownText(e).slice(0, 12)}」` : ""}`;
  const lum = (c: string) => { const m = c.match(/[\d.]+/g)!.map(Number); return m[0]! * 0.3 + m[1]! * 0.6 + m[2]! * 0.1; };
  if (kind === "long") { if (getComputedStyle(e).display === "inline") st.display = "inline-block"; st.width = `${b.width}px`; st.whiteSpace = "nowrap"; e.append(ownText(e)); }
  else if (kind === "wrap") { st.display = "block"; st.whiteSpace = "normal"; const g = document.createRange(); g.selectNodeContents(e); st.width = `${Math.max(16, g.getBoundingClientRect().width * 0.55)}px`; st.wordBreak = "break-all"; }
  else if (kind === "shift") st.transform = "translate(8px, 5px)";
  else if (kind === "shift1") st.transform = "translate(1px, 0)";
  else if (kind === "lap") { const p = e.previousElementSibling ?? e.nextElementSibling ?? e.parentElement!, q = p.getBoundingClientRect(); const dx = q.left - b.left, dy = q.top - b.top; st.transform = Math.abs(dx) + Math.abs(dy) < 12 ? "translate(-40px, 14px)" : `translate(${Math.sign(dx) * Math.min(Math.abs(dx), 90)}px, ${Math.sign(dy) * Math.min(Math.abs(dy), 60)}px)`; }
  else if (kind === "tint") st.color = lum(getComputedStyle(e).color) > 128 ? "#ffd0a0" : "#7a3cff";
  else if (kind === "dim") st.filter = "brightness(.9)";
  else if (kind === "gone") st.visibility = "hidden";
  else if (kind === "bold") st.fontWeight = +getComputedStyle(e).fontWeight >= 600 ? "400" : "700";
  else if (kind === "size") st.fontSize = `${parseFloat(getComputedStyle(e).fontSize) + 2}px`;
  const n = e.getBoundingClientRect(), u = { l: Math.min(b.left, n.left), t: Math.min(b.top, n.top), r: Math.max(b.right, n.right), b: Math.max(b.bottom, n.bottom) };
  return { what: name, at: [Math.round(u.l), Math.round(u.t), Math.round(u.r - u.l), Math.round(u.b - u.t)] };
}
/** 時間を待たずに、1回だけ順番をゆずる（隠れた窓ではタイマーが遅くなるため） */
export const tick = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
