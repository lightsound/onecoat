import fs from "node:fs"; import { encode } from "gpt-tokenizer"; import * as X from "./ctx.mjs";
const design = `Design rules of this product
- 1画面で一番大事なものを1つだけ大きく見せ、ほかは静かにする。
- 緑（accent）は、主なボタン1つと、選ばれている状態だけに使う。
- まとまりの間は広く（gap-8以上）、まとまりの中は狭く（gap-2〜4）あける。
- カードは1つのものに1枚。カードの中にカードを入れない。
- 補足は小さく、muted で。同じことを2回書かない。
- 押せるものは右下にそろえる。取り消しなどの重い操作は目立たせない。`;
const req = (extra = "") => `${X.rules.replace("- Change only what was asked. Visible text is Japanese.", "- Visible text is Japanese. The screen must work from 375px phones to 1200px desktops.")}
- Icon only has the three names listed. Do not import anything else.

Create a new screen in two files, in this order. Reply with the two files only, each as a line "FILE: <path>" followed by a fenced code block. No explanations.
1. ui/screens/Bookings/Bookings.data.ts: sample data. import type { BookingsProps } from "./Bookings"; export const normal: BookingsProps = …; export const empty: BookingsProps = …. For photos use "/p/1.svg" to "/p/6.svg". Today is 2027-03-01.
2. ui/screens/Bookings/Bookings.tsx: exports type BookingsProps and the default function Bookings.

Request: 自分の予約の一覧画面。次の泊まりがひと目でわかるように。これからの予約（3件）と、過去の宿泊（4件）を見られる。これからの予約は内容を見る・取り消すができ、過去の宿泊はもう一度予約できる。予約が1件もないときの見せ方も。${extra}`;
const css = `--- ${X.CSS}\n${X.all[X.CSS]}`, src = (f) => `--- ${f}\n${X.all[f]}`;
const V = {
  min: req(),
  rule: `${css}\n\n${design}\n\n${req()}`,
  full: `${css}\n\n${design}\n\nExisting screens of this product, for its habits. Do not copy their layout when the content asks for another.\n${src(X.SCR)}\n\n${src(X.FAV)}\n\n${req()}`,
  img: `${css}\n\n${design}\n\nThe two attached pictures (reserve.png, favorites.png) show existing screens of this product, for its habits. Do not copy their layout when the content asks for another.\n\n${req()}`,
};
for (const k in V) { fs.writeFileSync(`prompts/new-${k}.md`, V[k]); console.log(k, encode(V[k]).length); }
fs.writeFileSync("prompts/ideas.md", `${design}\n\n${req().match(/Request: ([\s\S]*)/)[1]}\n\n上の画面を作る前に、利用者が選べるように方向の違う案を3つ考えてください。色や飾りの違いではなく、「何を主役にするか」「どう並べ、どうたどるか」というUXの違いで分けます。各案を1行、60〜100字の日本語で。番号と案だけを返し、説明は書かない。`);
