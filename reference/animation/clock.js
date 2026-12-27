// ツール側が画面を読み込む前に入れる時計。止める・ちょうど n ミリ秒の絵にする・終わりまで進める。リポジトリには入れない
(() => {
  const R = { now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window), set: setTimeout.bind(window), clear: clearTimeout.bind(window) };
  let frozen = false, at = 0, off = 0, id = 1e6; const frames = new Map(), timers = new Map(), base = Date.now() - R.now();
  const now = () => (frozen ? at : R.now() - off);
  performance.now = now; Date.now = () => Math.round(base + now());
  const loop = () => { if (!frozen) tick(now()); R.raf(loop); };
  const tick = (t) => { const f = [...frames.values()]; frames.clear(); for (const cb of f) try { cb(t); } catch (e) { console.error(e); } };
  const due = () => { for (const [k, x] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (x.at <= at && timers.delete(k)) { if (x.every !== undefined) timers.set(k, { ...x, at: at + Math.max(4, x.every) }); x.cb(...x.args); } };
  window.requestAnimationFrame = (cb) => (frames.set(++id, cb), id); window.cancelAnimationFrame = (i) => frames.delete(i);
  const timer = (cb, ms, args, every) => { const k = ++id; const arm = () => { const x = timers.get(k); if (!x || frozen) return; const left = x.at - now(); if (left > 0) return void R.set(arm, left); if (every !== undefined) { x.at = now() + Math.max(4, every); R.set(arm, every); } else timers.delete(k); cb(...args); }; timers.set(k, { cb, args, at: now() + (ms || 0), every, arm }); R.set(arm, ms || 0); return k; };
  window.setTimeout = (cb, ms, ...a) => timer(cb, ms, a); window.setInterval = (cb, ms, ...a) => timer(cb, ms, a, ms || 0); window.clearTimeout = window.clearInterval = (i) => timers.delete(i);
  const own = new Map(); const settle = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  const hold = () => { for (const a of document.getAnimations()) if (own.has(a) && a.playState === "running" && typeof a.startTime === "number") { const t = Math.max(0, at - a.startTime); a.pause(); a.currentTime = t; own.set(a, t); } for (const a of document.getAnimations()) if (!own.has(a) && a.timeline === document.timeline) { a.pause(); own.set(a, Number(a.currentTime) > 0 && !frozenStart ? Number(a.currentTime) : 0); a.currentTime = own.get(a); } };
  let frozenStart = false;
  window.__clock = {
    freeze() { at = now(); frozen = true; frozenStart = false; hold(); frozenStart = true; },
    async seek(ms) { for (let left = ms; left > 0.01; ) { const d = Math.min(1000 / 60, left); left -= d; at += d; for (const [a, t] of own) { const end = Number(a.effect?.getComputedTiming().endTime); const n = t + d; own.set(a, n); if (n >= end) { own.delete(a); try { a.finish(); } catch { a.currentTime = n; } } else a.currentTime = n; } due(); tick(at); await settle(); await settle(); hold(); } },
    async end(ms = 1200) { await this.seek(ms); for (let i = 0; i < 4; i++) { if (i) await this.seek(60); for (const a of document.getAnimations()) if (a.timeline === document.timeline && Number.isFinite(Number(a.effect?.getComputedTiming().endTime))) { own.delete(a); a.finish(); } await settle(); } },
    run() { off = R.now() - at; frozen = false; for (const a of own.keys()) a.play(); own.clear(); for (const x of timers.values()) x.arm(); },
  };
  R.raf(loop);
})();
