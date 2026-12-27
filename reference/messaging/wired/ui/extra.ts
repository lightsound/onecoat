(window as any).extra = async (x: any) => {
  const { mygo, log, sleep, st, ui, fold, evs, add, ready, until, cfg, setTick } = x; const N = +(cfg.n ?? 6);
  const fr: HTMLIFrameElement[] = []; for (let i = 1; i <= N; i++) fr.push(add(i)); await ready(N); await sleep(1200);
  const raws = new Map<any, any>(), peeks = new Map<any, any>(); let watchers: (() => void)[] = []; setTick((e: any) => { raws.set(e.source, e.data.raw); peeks.set(e.source, e.data.peek); for (const w of watchers) w(); });
  const peekAll = async () => { peeks.clear(); for (const f of fr) f.contentWindow!.postMessage("ask", "*"); const t = performance.now(); while (peeks.size < N && performance.now() - t < 3000) await sleep(10); return fr.map(f => peeks.get(f.contentWindow)); };
  const sbtn = (k: string, pad: number) => `import { createSignal } from "solid-js";\nexport default function Button() { const [n, set] = createSignal(0); return <button id="b" class="text-accent box pl-[${pad}px]" onClick={() => set(n() + 1)}><i id="v">${k}</i> <b id="n">{n()}</b></button>; }\n`;
  const btn = (k: string, pad: number) => cfg.fw !== "react" ? sbtn(k, pad) : `import { useState } from "react";\nexport default function Button() { const [n, set] = useState(0); return <button id="b" className="text-accent box pl-[${pad}px]" onClick={() => set(n + 1)}><i id="v">${k}</i> <b id="n">{n}</b></button>; }\n`;
  const rgb = (k: number) => `rgb(${k % 250}, ${(k >> 3) % 250}, 7)`, tok = (k: number) => `:root { --accent: ${rgb(k)}; }\n`, pl = (k: number) => `.box { border-top-width: ${k % 40 + 1}px; }\n`;
  /** 指紋が全部そろうまで待ち、そろった瞬間に本当に見えている物を確かめる。rawは「JSの指紋だけ」で言った場合 */
  const shown = (f: string, h: () => string, ok: (p: any) => boolean, ms = 3000) => new Promise<{ ms: number | null; lie: boolean; rawlie: boolean | null }>(r => { const t = performance.now(); let rawlie: boolean | null = null, end = false;
    const w = () => { if (end || !h()) return; if (rawlie === null && f.endsWith("x") && fr.every(q => raws.get(q.contentWindow)?.[f] === h())) rawlie = !fr.every(q => ok(peeks.get(q.contentWindow)));
      const all = fr.every(q => evs.get(q.contentWindow)?.[f] === h()); if (all) { end = true; watchers = []; r({ ms: performance.now() - t, lie: !fr.every(q => ok(peeks.get(q.contentWindow))), rawlie }); } };
    watchers = [w]; setTimeout(() => { if (!end) { end = true; watchers = []; r({ ms: null, lie: false, rawlie }); } }, ms); const iv = setInterval(() => { if (end) clearInterval(iv); else w(); }, 20); });
  let k = 10; const one = async (f: string, txt: string, ok: any) => { let h = ""; const p = shown(f, () => h, ok); h = await mygo.call("Core.Write", f, txt); return p; };
  const say = (name: string, r: any[]) => log({ 直し: name, 回: r.length, 映った: r.filter(q => q.ms !== null).length, ms: st(r.filter(q => q.ms !== null).map(q => q.ms)), うその映った: r.filter(q => q.lie).length, JSの指紋だけで言った場合のうそ: r.filter(q => q.rawlie).length });
  if (cfg.mode === "extra") {
    const click = () => { for (const f of fr) f.contentWindow!.postMessage("click", "*"); };
    click(); await sleep(200); let p0 = await peekAll(); log({ はじめ: p0[0] });
    const keep = async (name: string, f: string, t: string, ok: any) => { const r = await one(f, t, ok); const p = await peekAll(); log({ 直し: name, ms: r.ms, 状態: `${p0[0].n}→${p[0].n}`, 読み込み直し: p[0].boot !== p0[0].boot, 見た目: p[0] }); click(); await sleep(150); p0 = await peekAll(); };
    k++; await keep("色の変数(tokens.css)", "src/tokens.css", tok(k), (p: any) => p?.color === rgb(k)); k++; await keep("ふつうのCSS", "src/plain.css", pl(k), () => true); k++; await keep("部品(Button.tsx)", "src/Button.tsx", btn("v" + k, k), (p: any) => p?.v === "v" + k);
    const s1 = await mygo.call("Core.Read", "src/screens/S1.tsx"); { const h = await mygo.call("Core.Write", "src/screens/S1.tsx", s1.replace("Screen 1", "Screen one")); await sleep(800); const p = await peekAll(); log({ 直し: "親の画面(S1.tsx)", 指紋: fold()["src/screens/S1.tsx"] === h, 状態: `${p0[0].n}→${p[0].n}`, 読み込み直し: p[0].boot !== p0[0].boot }); p0 = p; }
    let r: any[] = []; for (let i = 0; i < 30; i++) { k++; const q = k; r.push(await one("src/tokens.css", tok(q), (p: any) => p?.color === rgb(q))); await sleep(70); } say("CSSだけ(@importの先)", r);
    r = []; for (let i = 0; i < 30; i++) { k++; const q = k; r.push(await one("src/plain.css", pl(q), (p: any) => p?.bt === (q % 40 + 1) + "px")); await sleep(70); } say("CSSだけ(ふつう)", r);
    r = []; for (let i = 0; i < 40; i++) { k++; const q = k; r.push(await one("src/Button.tsx", btn("v" + q, q), (p: any) => p?.v === "v" + q && p.pad === q + "px")); await sleep(70); } say("Tailwindの新しい指定つきの部品", r);
    // 本体が落ちる
    const b0 = (await peekAll()).map((p: any) => p.boot + "/" + p.n).join(); await mygo.call("Core.KillCore"); await sleep(600); log({ 本体が落ちたあと枠はそのまま: (await peekAll()).map((p: any) => p.boot + "/" + p.n).join() === b0 }); k++; { const q = k; log({ そのあとの直し: await one("src/Button.tsx", btn("v" + q, q), (p: any) => p?.pad === q + "px") }); }
    // Viteが落ちる
    await mygo.call("Core.KillVite"); k++; const q = k; const t = performance.now(); log({ Viteが落ちて起こし直し: await (async () => { let h = await mygo.call("Core.Write", "src/Button.tsx", btn("v" + q, q)); return shown("src/Button.tsx", () => h, (p: any) => p?.pad === q + "px", 9000); })() });
    // 設定ファイル
    const cf = await mygo.call("Core.Read", "vite.config.ts"); await mygo.call("Core.Write", "vite.config.ts", cf + "\n//x"); await sleep(1500); k++; { const q = k; log({ 設定を変えたあとの直し: await one("src/Button.tsx", btn("v" + q, q), (p: any) => p?.pad === q + "px") }); }
  }
  if (cfg.mode === "twice") for (const [f, mk, okf] of [["src/Button.tsx", (q: number) => btn("v" + q, q), (q: number) => (p: any) => p?.v === "v" + q && p.pad === q + "px"], ["src/tokens.css", tok, (q: number) => (p: any) => p?.color === rgb(q)]] as any) for (const gap of (cfg.gaps ?? "5,20,35,48,70").split(",").map(Number)) {
    const r: any[] = []; for (let i = 0; i < 10; i++) { k += 2; const q = k; let h = ""; const p = shown(f, () => h, okf(q), 3000); h = await mygo.call("Core.Write2", f, mk(q - 1), mk(q), gap); const z = await p; r.push(z); if (z.lie || z.ms === null) { const a = JSON.stringify(peeks.get(fr[0]!.contentWindow)); if (z.lie && cfg.stop) { log({ 最初のうそ: q, h }); await sleep(300); mygo.call("Core.Log", "END"); await sleep(9999); } await sleep(700); log({ うそ: q, 期待: f, その瞬間: a, "0.7秒後": (await peekAll())[0], 指紋: evs.get(fr[0]!.contentWindow)?.[f], h }); } await sleep(120); }
    say(`${f} 続けて2回 間${gap}ms`, r);
  }
  if (cfg.mode === "vite") { for (let i = 0; i < 4; i++) { const b = (await peekAll()).map((p: any) => p.boot).join(); await sleep(300); await mygo.call("Core.KillVite"); k++; const q = k; const h = await mygo.call("Core.Write", "src/Button.tsx", btn("v" + q, q)); log({ Viteが落ちて起こし直し: await shown("src/Button.tsx", () => h, (p: any) => p?.pad === q + "px", 9000), 枠は開き直した: (await peekAll()).map((p: any) => p?.boot).join() !== b }); await sleep(500); } }
  if (cfg.mode === "broken") { let rescues = 0; addEventListener("message", e => { if (e.data?.t === "rescue") rescues++; });
    const F = "src/Button.tsx", W = (t: string) => mygo.call("Core.Write", F, t);
    for (const [name, steps] of (([["ふつうの直し", (q: number) => [btn("v" + (q - 1), q - 1)]], ["空のファイル→直す", (q: number) => ["", btn("v" + (q - 1), q - 1)]], ["書き間違い→直す", (q: number) => [btn("v", 1).slice(0, 90), btn("v" + (q - 1), q - 1)]], ["部品でない物も書き出す→戻す", (q: number) => [btn("x", 1) + "export const z = 1;", btn("v" + (q - 1), q - 1)]], ["消す→作り直す", (q: number) => [null, btn("v" + (q - 1), q - 1)]]] as any).filter((x: any) => !cfg.only || x[0].includes(cfg.only)))) {
      await W(btn("v1", 1)); await sleep(300); for (const f of fr) f.src = f.src; await sleep(1200); rescues = 0; const r: any[] = []; for (let i = 0; i < 4; i++) { k += 2; const q = k; for (const t of steps(q)) { if (t === null) await mygo.call("Core.Remove", F); else await W(t); await sleep(400); } r.push(await one(F, btn("v" + q, q), (p: any) => p?.v === "v" + q && p.pad === q + "px")); await sleep(150); if (r.at(-1).lie) log({ q, 見えている: await peekAll(), raw: raws.get(fr[0]!.contentWindow) }); }
      say(name + "→もう一度直す 開き直し" + rescues, r); }
  }
  if (cfg.mode === "plain") for (let i = 0; i < 3; i++) { const F = "src/Button.tsx"; await mygo.call("Core.Write", F, btn("a" + i, 2)); await sleep(500); const a = (await peekAll())[0]?.v; await mygo.call("Core.Write", F, ""); await sleep(500); await mygo.call("Core.Write", F, btn("b" + i, 3)); await sleep(500); const b = (await peekAll())[0]?.v; await mygo.call("Core.Write", F, btn("c" + i, 4)); await sleep(800); log({ 直した: a, 空のあと直した: b, もう一度直した: (await peekAll())[0]?.v, 期待: `a${i} b${i} c${i}` }); }
  if (cfg.mode === "newfile") { const r: any[] = [], r2: any[] = []; for (let i = 0; i < 12; i++) { k += 3; const q = k; await mygo.call("Core.Write", `src/Fresh${q}.tsx`, `export default function Fresh() { return <b id="fr" class="pl-[${q}px]">f</b>; }\n`);
      const t = `import Fresh from "./Fresh${q}.tsx";\n` + btn("v" + q, q).replace("</button>", "<Fresh /></button>"); r.push(await one("src/Button.tsx", t, (p: any) => p?.v === "v" + q && p.fr === q + "px")); await sleep(400); if (i === 0) log({ "0.4秒後": (await peekAll())[0] }); const z = { ms: 1, lie: (await peekAll()).some((p: any) => p?.fr !== q + "px"), rawlie: null }; r2.push(z);
      r.push(await one(`src/Fresh${q}.tsx`, `export default function Fresh() { return <b id="fr" class="pl-[${q + 1}px]">f</b>; }\n`, (p: any) => p?.fr === (q + 1) + "px")); await sleep(100); }
    say("新しいファイル＋新しい指定", r); say("0.4秒たっても違う", r2); }
  await sleep(300); mygo.call("Core.Log", "END");
};
