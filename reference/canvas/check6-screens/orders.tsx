// 重めの画面の代わり。110行の一覧表（要素は約1,000個）。
import { For } from "solid-js";
const names = ["青木 商店", "North & Pine", "株式会社みなと", "Kei Atlas", "ハルカ工房", "Tidal Room", "山の音楽堂"];
const rows = Array.from({ length: 110 }, (_, i) => ({ id: 10480 - i, name: names[(i * 5) % 7]!, date: `2026-12-${String(23 - (i % 22)).padStart(2, "0")}`, yen: ((i * 7919) % 480 + 12) * 100, state: ["発送済み", "準備中", "入金待ち"][i % 3]!, n: (i * 3) % 9 + 1 }));
const tone = { 発送済み: "#2f7d4f", 準備中: "#b26a00", 入金待ち: "#b3261e" } as Record<string, string>;
export default function Orders() {
  return (
    <main class="screen" style={{ width: "1200px", height: "800px", display: "flex" }}>
      <nav style={{ width: "200px", padding: "24px", background: "var(--raised)", display: "grid", gap: "14px", "align-content": "start" }}>
        <b style={{ "font-size": "20px" }}>Orders</b>
        <For each={["注文", "商品", "お客さま", "在庫", "発送", "売上", "設定"]}>{(t) => <span>{t}</span>}</For>
      </nav>
      <section style={{ flex: "1", padding: "24px 32px", overflow: "hidden" }}>
        <h1 style={{ "font-size": "32px", "margin-bottom": "16px" }}>注文一覧</h1>
        <div style={{ height: "690px", "overflow-y": "auto", background: "var(--surface)", "border-radius": "14px", "box-shadow": "0 6px 24px rgb(0 0 0 / .12)" }}>
          <For each={rows}>{(r) => (
            <div style={{ display: "grid", "grid-template-columns": "44px 80px 1fr 130px 70px 110px 110px 60px", gap: "12px", "align-items": "center", padding: "9px 18px", "border-bottom": "1px solid var(--line)" }}>
              <i style={{ width: "36px", height: "36px", "border-radius": "8px", background: `linear-gradient(135deg, hsl(${(r.id * 37) % 360} 55% 62%), hsl(${(r.id * 91) % 360} 50% 38%))` }} />
              <span>#{r.id}</span><b class="truncate">{r.name}</b><span>{r.date}</span><span>{r.n} 点</span>
              <span style={{ "text-align": "right" }}>¥{r.yen.toLocaleString()}</span>
              <span style={{ color: "#fff", background: tone[r.state], padding: "3px 10px", "border-radius": "99px", "font-size": "13px", "text-align": "center" }}>{r.state}</span>
              <button class="button soft" style={{ padding: "4px 10px" }}>開く</button>
            </div>
          )}</For>
        </div>
      </section>
    </main>
  );
}
