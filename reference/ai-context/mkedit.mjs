import fs from "node:fs"; import { encode } from "gpt-tokenizer"; import * as X from "./ctx.mjs";
// 正解はAIに見せる前に決めた。need: その中身がないと正しく直せないもの
export const cases = [
  { at: "Button154", t: "ここのボタンだけ大きくして" },
  { at: "Card79", t: "このプランを一番上に出して。見た目は変えない" },
  { at: "section116", t: "この欄はいらない" },
  { at: "div150", t: "合計の下に小さく「税・サービス料込み」と入れて。スマホの方の合計にも" },
  { at: "Card130", t: "カードに薄い影を付けて。どの画面のカードも同じように", need: "part Card" },
  { at: "Badge34", t: "このバッジ、緑の塗りをやめて、枠線だけの見た目にして", need: "part Badge" },
  { at: "Price152", t: "やっぱり、さっき直す前の大きさに戻して", need: "history" },
  { at: "header31", t: "宿の名前と「最大4名」の並べ方を、お気に入り画面の見出しと件数の並べ方にそろえて。地域のバッジは名前の下に残す", need: "screen Favorites" },
  { at: "Text101", t: "ここの下に、取り消しの決まりを仕様のとおりに1〜2文で書いて", need: "spec" },
  { at: "section96", t: "日付と人数を横に並べて。スマホでは縦のまま" },
  { at: "div133a", t: "内訳は最初は閉じておいて、押したら開くようにして" },
  { at: "Loading52", t: "読込中は、3枚のカードが並んでいる形の灰色の板にして" },
  { at: "Button61", t: "丸くして", ask: true },
  { at: "section106", t: "ここ、なんか違う", ask: true },
];
const index = (lines) => `Available but not shown: ${lines ? "lines <name> (any lines marked hidden), " : ""}part <Name> (the code of any part), theme (ui/theme.css), screen Favorites (お気に入り画面のコード), spec (この画面の仕様), history (この画面への最近の頼みごとと結果)`;
const head = (how, need) => `${X.rules}

${X.CMD}
${X.ASK}${need ? "\n" + X.NEED : ""}

${how}
Treat every comment on its own, as if the others did not exist. Answer each under a heading line "## <number>" with nothing but the commands above. No explanations.
`;
export const make = {
  part: () => head(`Below are ${cases.length} separate comments. Each has its own view of the code, cut down to the area the user pointed at. For each comment use only its own view: what you see under another comment is not available to it.`, true) + index(true) + "\n\n" + cases.map((c, i) => `=== ${i + 1}\n${X.region(X.SCR, c.at)}\nComment on ${X.SCR} ${c.at}: ${c.t}`).join("\n\n"),
  file: () => head(`Below are the screen file and then ${cases.length} separate comments.`, true) + `${index()}\n\n${X.view(X.SCR)}\n\n` + cases.map((c, i) => `${i + 1}. ${X.SCR} ${c.at}: ${c.t}`).join("\n"),
  all: () => head(`Below are the files, the spec, the recent requests, and then ${cases.length} separate comments.`, false) + `\n${Object.keys(X.all).map(X.view).join("\n\n")}\n\n${X.spec}\n\n${X.history}\n\n` + cases.map((c, i) => `${i + 1}. ${X.SCR} ${c.at}: ${c.t}`).join("\n"),
};
if (process.argv[1].endsWith("mkedit.mjs")) {
  for (const k in make) { fs.writeFileSync(`prompts/edit-${k}.md`, make[k]()); console.log(k, encode(make[k]()).length); }
  const hd = encode(head("", true)).length; console.log("共通", hd, "1件ずつ: 所だけ", cases.map((c) => encode(X.region(X.SCR, c.at)).length).join(" "), "画面全部", encode(X.view(X.SCR)).length, "全部", encode(Object.keys(X.all).map(X.view).join("\n")).length, "部品1つ", X.partFiles.map((f) => encode(X.view(f)).length).join(" "), "仕様", encode(X.spec).length, "記録", encode(X.history).length);
  // 1件だけの頼みごと（時間を見る用）
  const one = (c) => head("Below are the screen file and one comment. Answer without a heading line.", true).replace(/Treat every comment[^\n]*\n/, "Answer with nothing but the commands above. No explanations.\n") + `${index()}\n\n${X.view(X.SCR)}\n\nComment on ${X.SCR} ${c.at}: ${c.t}`;
  fs.writeFileSync("prompts/one-a.md", one(cases[0])); fs.writeFileSync("prompts/one-b.md", one(cases[10]));
  fs.writeFileSync("prompts/big.md", one({ at: "main29", t: "1ページに全部並んでいて長いので、「1 プラン」「2 日付と人数」「3 確認」の3段階に分けて。上に今どの段階かを出す。「次へ」「戻る」で移り、日付を選ぶまで2から3へは進めない。要望の欄は3に。右の予約の内容は、パソコンではどの段階でも出したままで、「予約する」は3だけに出す。スマホの下のバーは、1と2では合計と「次へ」、3では合計と「予約する」にする" }));
}
