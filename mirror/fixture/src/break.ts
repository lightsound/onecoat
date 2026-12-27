// 親に言われたら、わざと画面を壊す（直したあとの「見た目の確かめ」が気づくかを見る。mirror/look.mjs）
addEventListener("message", (e) => {
  if (e.source !== parent || typeof e.data !== "string" || !e.data.startsWith("fixture-break ")) return;
  const kind = e.data.slice("fixture-break ".length);
  const add = (css: string, text = "") => {
    const el = document.createElement("div");
    el.style.cssText = css;
    el.textContent = text;
    document.body.append(el);
  };
  // 横にはみ出す
  if (kind === "wide") add("width:3000px;height:4px");
  // 文字が切れる
  if (kind === "clip") add("height:10px;overflow:hidden;width:60px", "長い文 長い文 長い文 長い文 長い文 長い文");
  // 上に別の物が重なって、ボタンが押せない
  if (kind === "cover") add("position:fixed;inset:0");
  // 文字の色が読みにくい（白い地に、うすい灰色の文字）
  if (kind === "pale") add("color:#ddd;background:#fff", "うすい文字");
  // 何も出ない
  if (kind === "blank") document.body.replaceChildren();
  parent.postMessage(`fixture-broken ${kind}`, "*");
});
