// 検査の決まり（ui-rules.mjs、class-rules.mjs）を、決まり1つずつ「これは止まる」「これは通る」で確かめる。
// 小さなファイルを一時の場所に書き、本物の検査の道具（oxlint）に1回だけ読ませて、出た知らせを見る。
import { afterAll, beforeAll, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

type Case = {
  rule: string; // 「検査の名前/決まりの名前」
  title: string;
  file: string; // 置く場所。決まりは場所を見て変わる
  code: string;
  stops?: string[]; // 止まるときの知らせの一部。出る数もこの数と同じ。無ければ「通る」
};

const screen = "src/ui/screens/A/A.tsx";
const part = "src/ui/parts/Box.tsx";
const app = "src/app/pages/A.tsx";
const data = "src/data/read.ts";

const cases: Case[] = [
  // ---- ui-only/imports: UIが読み込めるのは、ui/ の中と、画面に出すための部品だけ
  {
    rule: "ui-only/imports",
    title: "ui/ の外のファイル",
    file: screen,
    code: `import { x } from "../../../app/x";\nexport const y = x;`,
    stops: ["../../../app/x"],
  },
  { rule: "ui-only/imports", title: "許していない部品", file: screen, code: `import { x } from "lodash";\nexport const y = x;`, stops: ["lodash"] },
  { rule: "ui-only/imports", title: "名前の頭だけ同じ部品", file: screen, code: `import { x } from "solid-jsx";\nexport const y = x;`, stops: ["solid-jsx"] },
  { rule: "ui-only/imports", title: "外のファイルをそのまま出し直す", file: screen, code: `export { x } from "../../../data/x";`, stops: ["../../../data/x"] },
  { rule: "ui-only/imports", title: "外のファイルを全部出し直す", file: screen, code: `export * from "../../../data/x";`, stops: ["../../../data/x"] },
  {
    rule: "ui-only/imports",
    title: "あとから読み込む形",
    file: screen,
    code: `export const load = () => import("../../../app/x");`,
    stops: ["../../../app/x"],
  },
  {
    rule: "ui-only/imports",
    title: "名前を組み立てて読み込む",
    file: screen,
    code: `export const load = (p: { name: string }) => import(p.name);`,
    stops: ["決まった文字でない名前"],
  },
  { rule: "ui-only/imports", title: "import.meta", file: screen, code: `export const mode = import.meta.env;`, stops: ["import.meta"] },
  {
    rule: "ui-only/imports",
    title: "uiParts の部品を画面で直接",
    file: screen,
    code: `import { marked } from "marked";\nexport const m = marked;`,
    stops: ["marked"],
  },
  { rule: "ui-only/imports", title: "solid-js", file: screen, code: `import { createSignal } from "solid-js";\nexport const s = createSignal;` },
  { rule: "ui-only/imports", title: "solid-js の中の道", file: screen, code: `import { createStore } from "solid-js/store";\nexport const s = createStore;` },
  { rule: "ui-only/imports", title: "@ui-sdk/solid", file: part, code: `import { Dialog } from "@ui-sdk/solid";\nexport const d = Dialog;` },
  { rule: "ui-only/imports", title: "ui/ の中の部品", file: screen, code: `import { Button } from "../../parts/Button";\nexport const b = Button;` },
  { rule: "ui-only/imports", title: "uiParts の部品を parts/ で包む", file: part, code: `import { marked } from "marked";\nexport const m = marked;` },
  {
    rule: "ui-only/imports",
    title: "uiParts の部品を lib/ で包む",
    file: "src/ui/lib/md.ts",
    code: `import { marked } from "marked";\nexport const m = marked;`,
  },
  { rule: "ui-only/imports", title: "読み込みの無い export", file: screen, code: `export const x = 1;` },
  {
    rule: "ui-only/imports",
    title: "ui/ の外の .stories.ts が型と見本を読む",
    file: "src/app/A.stories.ts",
    code: `import type { T } from "./types";\nexport type U = T;`,
  },
  {
    rule: "ui-only/imports",
    title: "ui/ の外の .stories.ts が処理を読む",
    file: "src/app/A.stories.ts",
    code: `import { r } from "./rules";\nexport const x = r;`,
    stops: ["./rules"],
  },

  // ---- ui-only/globals: UIが使える「どこからでも使える名前」は一覧にある物だけ
  { rule: "ui-only/globals", title: "fetch", file: screen, code: `export const go = () => fetch("/x");`, stops: ["fetch"] },
  { rule: "ui-only/globals", title: "window", file: screen, code: `export const w = () => window.innerWidth;`, stops: ["window"] },
  { rule: "ui-only/globals", title: "localStorage", file: screen, code: `export const v = () => localStorage.getItem("a");`, stops: ["localStorage"] },
  { rule: "ui-only/globals", title: "document の中身", file: screen, code: `export const t = () => document.title;`, stops: ["document"] },
  { rule: "ui-only/globals", title: "setTimeout", file: screen, code: `export const later = (f: () => void) => setTimeout(f, 10);`, stops: ["setTimeout"] },
  {
    rule: "ui-only/globals",
    title: "一覧にある名前",
    file: screen,
    code: `export const m = (a: number) => Math.max(a, 2) + Number("1") + JSON.stringify(a).length;`,
  },
  {
    rule: "ui-only/globals",
    title: "document の、聞く・やめる・今の場所",
    file: screen,
    code: `export const on = (f: () => void) => { document.addEventListener("keydown", f); document.removeEventListener("keydown", f); return document.activeElement; };`,
  },
  { rule: "ui-only/globals", title: "型としてだけ使う", file: screen, code: `export const f = (w: Window, s: Storage) => [w, s];` },
  { rule: "ui-only/globals", title: "自分で作った名前", file: screen, code: `const fetch = (a: string) => a;\nexport const go = () => fetch("/x");` },
  { rule: "ui-only/globals", title: "読み込んだ名前", file: screen, code: `import { open } from "../../parts/open";\nexport const go = () => open();` },

  // ---- ui-only/clock: UIは時刻、乱数、見る人の環境を自分で読まない
  { rule: "ui-only/clock", title: "new Date()", file: screen, code: `export const now = () => new Date();`, stops: ["今の時刻を自分で読まない。app/"] },
  { rule: "ui-only/clock", title: "Date から取り出す", file: screen, code: `const { now } = Date;\nexport const n = now;`, stops: ["取り出さない"] },
  { rule: "ui-only/clock", title: "Math から取り出す", file: screen, code: `const { random } = Math;\nexport const n = random;`, stops: ["取り出さない"] },
  { rule: "ui-only/clock", title: "ownerDocument", file: screen, code: `export const d = (e: Element) => e.ownerDocument;`, stops: ["ownerDocument"] },
  { rule: "ui-only/clock", title: "defaultView", file: screen, code: `export const d = (e: Document) => e.defaultView;`, stops: ["defaultView"] },
  { rule: "ui-only/clock", title: "baseURI", file: screen, code: `export const d = (e: Element) => e.baseURI;`, stops: ["baseURI"] },
  { rule: "ui-only/clock", title: 'Date["now"]', file: screen, code: `export const n = Date["now"];`, stops: ["名前をそのまま書く"] },
  { rule: "ui-only/clock", title: "Math[名前]", file: screen, code: `export const n = (k: "random") => Math[k];`, stops: ["名前をそのまま書く"] },
  { rule: "ui-only/clock", title: "Date()", file: screen, code: `export const n = () => Date();`, stops: ["今の時刻を自分で読まない。"] },
  {
    rule: "ui-only/clock",
    title: "何も渡さない format()",
    file: screen,
    code: `export const n = (f: Intl.DateTimeFormat) => f.format();`,
    stops: ["今の時刻を自分で読まない。"],
  },
  {
    rule: "ui-only/clock",
    title: "何も渡さない formatToParts()",
    file: screen,
    code: `export const n = (f: Intl.DateTimeFormat) => f.formatToParts();`,
    stops: ["今の時刻を自分で読まない。"],
  },
  {
    rule: "ui-only/clock",
    title: "言語を渡さない toLocaleString()",
    file: screen,
    code: `export const n = (a: number) => a.toLocaleString();`,
    stops: ["言語を渡す"],
  },
  {
    rule: "ui-only/clock",
    title: "言語を渡さない toLocaleDateString()",
    file: screen,
    code: `export const n = (a: Date) => a.toLocaleDateString();`,
    stops: ["言語を渡す"],
  },
  {
    rule: "ui-only/clock",
    title: "言語を渡さない toLocaleTimeString()",
    file: screen,
    code: `export const n = (a: Date) => a.toLocaleTimeString();`,
    stops: ["言語を渡す"],
  },
  { rule: "ui-only/clock", title: "Date.now()", file: screen, code: `export const n = () => Date.now();`, stops: ["Date.now()"] },
  { rule: "ui-only/clock", title: "Math.random()", file: screen, code: `export const n = () => Math.random();`, stops: ["Math.random()"] },
  { rule: "ui-only/clock", title: "受け取った時刻から作る", file: screen, code: `export const d = (t: number) => new Date(t);` },
  { rule: "ui-only/clock", title: "値を渡す format()", file: screen, code: `export const n = (f: Intl.DateTimeFormat, d: Date) => f.format(d);` },
  { rule: "ui-only/clock", title: "言語を渡す toLocaleString()", file: screen, code: `export const n = (a: number, lang: string) => a.toLocaleString(lang);` },
  { rule: "ui-only/clock", title: "Math の普通の計算", file: screen, code: `export const n = (a: number) => Math.max(a, 2) + Math.round(a);` },

  // ---- ui-only/tags: UIに置かないタグと属性
  { rule: "ui-only/tags", title: "<iframe>", file: part, code: `export const A = () => <iframe />;`, stops: ["<iframe>"] },
  { rule: "ui-only/tags", title: "<script>", file: part, code: `export const A = () => <script />;`, stops: ["<script>"] },
  { rule: "ui-only/tags", title: "<object>", file: part, code: `export const A = () => <object />;`, stops: ["<object>"] },
  { rule: "ui-only/tags", title: "<embed>", file: part, code: `export const A = () => <embed />;`, stops: ["<embed>"] },
  { rule: "ui-only/tags", title: "<link>", file: part, code: `export const A = () => <link />;`, stops: ["<link>"] },
  { rule: "ui-only/tags", title: "Frame.tsx の <script>", file: "src/ui/parts/Frame.tsx", code: `export const A = () => <script />;`, stops: ["<script>"] },
  {
    rule: "ui-only/tags",
    title: "Frame.tsx の <iframe>（映す枠はこの1ファイルだけ）",
    file: "src/ui/parts/Frame.tsx",
    code: `export const A = () => <iframe />;`,
  },
  {
    rule: "ui-only/tags",
    title: "書いてある行き先（/ で始まる）",
    file: part,
    code: `export const A = () => <a href="/s/winter">x</a>;`,
    stops: ["行き先を画面に書かない"],
  },
  {
    rule: "ui-only/tags",
    title: "書いてある行き先（https）",
    file: part,
    code: `export const A = () => <a href="https://example.com">x</a>;`,
    stops: ["行き先を画面に書かない"],
  },
  {
    rule: "ui-only/tags",
    title: "書いてある行き先（` の文字）",
    file: part,
    code: "export const A = (p: { id: string }) => <a href={`/s/${p.id}`}>x</a>;",
    stops: ["行き先を画面に書かない"],
  },
  {
    rule: "ui-only/tags",
    title: "組み立てた行き先",
    file: part,
    code: `export const A = (p: { id: string }) => <a href={"/s/" + p.id}>x</a>;`,
    stops: ["行き先を画面で組み立てない"],
  },
  {
    rule: "ui-only/tags",
    title: "組み立てた外の画像",
    file: part,
    code: `export const A = (p: { id: string }) => <img src={"https://example.com/" + p.id} />;`,
    stops: ["外の画像の住所を画面で組み立てない"],
  },
  {
    rule: "ui-only/tags",
    title: "書いてある外の画像",
    file: part,
    code: `export const A = () => <img src="https://example.com/a.png" />;`,
    stops: ["外の画像の住所を直接書かない"],
  },
  {
    rule: "ui-only/tags",
    title: "書いてある外の画像（poster）",
    file: part,
    code: `export const A = () => <video poster="https://example.com/a.png" />;`,
    stops: ["外の画像の住所を直接書かない"],
  },
  { rule: "ui-only/tags", title: "method", file: part, code: `export const A = () => <form method="post" />;`, stops: ["method"] },
  { rule: "ui-only/tags", title: "action", file: part, code: `export const A = (p: { to: string }) => <form action={p.to} />;`, stops: ["action"] },
  {
    rule: "ui-only/tags",
    title: "formaction",
    file: part,
    code: `export const A = (p: { to: string }) => <button formaction={p.to} />;`,
    stops: ["formaction"],
  },
  { rule: "ui-only/tags", title: "innerHTML", file: part, code: `export const A = (p: { html: string }) => <div innerHTML={p.html} />;`, stops: ["innerHTML"] },
  { rule: "ui-only/tags", title: "ping", file: part, code: `export const A = (p: { href: string }) => <a href={p.href} ping="x">x</a>;`, stops: ["ping"] },
  { rule: "ui-only/tags", title: "受け取った行き先", file: part, code: `export const A = (p: { href: string }) => <a href={p.href}>x</a>;` },
  { rule: "ui-only/tags", title: "同じ画面の中の行き先", file: part, code: `export const A = () => <a href="#top">x</a>;` },
  { rule: "ui-only/tags", title: "受け取った画像", file: part, code: `export const A = (p: { src: string }) => <img src={p.src} />;` },
  { rule: "ui-only/tags", title: "自分の画像", file: part, code: `export const A = () => <img src="/logo.svg" />;` },
  {
    rule: "ui-only/tags",
    title: "部品に渡す値（タグではない）",
    file: screen,
    code: `import { Go } from "../../parts/Go";\nexport const A = () => <Go href="/s/winter" method="post" />;`,
  },
  {
    rule: "ui-only/tags",
    title: "普通のタグ",
    file: part,
    code: `export const A = (p: { on: () => void }) => <button type="button" onClick={p.on}>x</button>;`,
  },

  // ---- ui-only/maybe-logic: 業務の計算らしい物を知らせる（今の設定では使っていない）
  { rule: "ui-only/maybe-logic", title: "かけ算", file: screen, code: `export const a = (p: { n: number }) => p.n * 2;`, stops: ["「*」の計算"] },
  { rule: "ui-only/maybe-logic", title: "割り算", file: screen, code: `export const a = (p: { n: number }) => p.n / 2;`, stops: ["「/」の計算"] },
  { rule: "ui-only/maybe-logic", title: "余り", file: screen, code: `export const a = (p: { n: number }) => p.n % 2;`, stops: ["「%」の計算"] },
  { rule: "ui-only/maybe-logic", title: "大小の比べ", file: screen, code: `export const a = (p: { n: number }) => p.n > 5;`, stops: ["大小の比べ"] },
  { rule: "ui-only/maybe-logic", title: "0や1との比べ", file: screen, code: `export const a = (p: { n: number }) => [p.n > 0, p.n >= 1, 0 < p.n, 1 <= p.n];` },
  { rule: "ui-only/maybe-logic", title: "足し算", file: screen, code: `export const a = (p: { n: number }) => p.n + 2;` },
  {
    rule: "ui-only/maybe-logic",
    title: "style と大きさの中",
    file: part,
    code: `export const A = (p: { n: number }) => <svg width={p.n * 2} style={{ height: p.n / 2 + "px" }} />;`,
  },

  // ---- ui-only/no-markup: app/ にHTMLや見た目を書かない
  { rule: "ui-only/no-markup", title: "HTMLのタグ", file: app, code: `export const A = () => <div />;`, stops: ["<div>"] },
  {
    rule: "ui-only/no-markup",
    title: "class",
    file: app,
    code: `import { S } from "../../ui/screens/S/S";\nexport const A = () => <S class="flex" />;`,
    stops: ["class"],
  },
  {
    rule: "ui-only/no-markup",
    title: "style",
    file: app,
    code: `import { S } from "../../ui/screens/S/S";\nexport const A = () => <S style={{ color: "red" }} />;`,
    stops: ["style"],
  },
  {
    rule: "ui-only/no-markup",
    title: "画面に値を渡すだけ",
    file: app,
    code: `import { S } from "../../ui/screens/S/S";\nexport const A = () => <S title="a" />;`,
  },

  // ---- ui-only/no-io: 通信と保存は data/ だけ
  { rule: "ui-only/no-io", title: "fetch", file: "src/app/go.ts", code: `export const go = () => fetch("/x");`, stops: ["fetch"] },
  { rule: "ui-only/no-io", title: "WebSocket", file: "src/app/go.ts", code: `export const go = () => new WebSocket("ws://x");`, stops: ["WebSocket"] },
  { rule: "ui-only/no-io", title: "localStorage", file: "src/app/go.ts", code: `export const go = () => localStorage.getItem("a");`, stops: ["localStorage"] },
  {
    rule: "ui-only/no-io",
    title: "受け取った窓の localStorage",
    file: "src/app/go.ts",
    code: `export const go = (w: Window) => w.localStorage;`,
    stops: ["localStorage"],
  },
  { rule: "ui-only/no-io", title: '["fetch"]', file: "src/app/go.ts", code: `export const go = (w: Window) => w["fetch"];`, stops: ["fetch"] },
  { rule: "ui-only/no-io", title: "sendBeacon", file: "src/app/go.ts", code: `export const go = (n: Navigator) => n.sendBeacon("/x");`, stops: ["sendBeacon"] },
  { rule: "ui-only/no-io", title: "通信の部品", file: "src/app/go.ts", code: `import axios from "axios";\nexport const a = axios;`, stops: ["axios"] },
  {
    rule: "ui-only/no-io",
    title: "通信の部品の中の道",
    file: "src/app/go.ts",
    code: `import { ConvexClient } from "convex/browser";\nexport const a = ConvexClient;`,
    stops: ["convex/browser"],
  },
  {
    rule: "ui-only/no-io",
    title: "自分で作った fetch という名前",
    file: "src/app/go.ts",
    code: `export const go = (fetch: (a: string) => string) => fetch("/x");`,
  },
  { rule: "ui-only/no-io", title: "data/ の関数を呼ぶ", file: "src/app/go.ts", code: `import { read } from "../data/read";\nexport const go = () => read();` },
  { rule: "ui-only/no-io", title: "名前の頭だけ同じ部品", file: "src/app/go.ts", code: `import { x } from "kysely";\nexport const a = x;` },

  // ---- ui-only/no-ui: data/ は画面を知らない
  { rule: "ui-only/no-ui", title: "部品", file: data, code: `import { Button } from "../ui/parts/Button";\nexport const b = Button;`, stops: ["ui/ の型だけ"] },
  { rule: "ui-only/no-ui", title: "画面", file: data, code: `import { A } from "../ui/screens/A/A";\nexport const b = A;`, stops: ["ui/ の型だけ"] },
  { rule: "ui-only/no-ui", title: "app/", file: data, code: `import { r } from "../app/rules";\nexport const b = r;`, stops: ["ui/ の型だけ"] },
  { rule: "ui-only/no-ui", title: "画面の型（名前.types）", file: data, code: `import type { T } from "../ui/screens/A/A.types";\nexport type U = T;` },
  { rule: "ui-only/no-ui", title: "画面の型（types）", file: data, code: `import type { T } from "../ui/screens/A/types";\nexport type U = T;` },
  { rule: "ui-only/no-ui", title: "ui/ の共通の型", file: data, code: `import type { T } from "../ui/types";\nexport type U = T;` },
  { rule: "ui-only/no-ui", title: "data/ の中", file: data, code: `import { c } from "./connection";\nexport const b = c;` },

  // ---- ui-only/place: 置いてよい場所と、ファイルの種類
  { rule: "ui-only/place", title: "決めていない場所", file: "src/utils/x.ts", code: `export const x = 1;`, stops: ["この場所は使わない"] },
  { rule: "ui-only/place", title: "ui/ の決めていないフォルダー", file: "src/ui/hooks/x.ts", code: `export const x = 1;`, stops: ["この場所は使わない"] },
  { rule: "ui-only/place", title: "src の直下の .ts", file: "src/x.ts", code: `export const x = 1;`, stops: ["この場所は使わない"] },
  { rule: "ui-only/place", title: ".js", file: "src/app/x.js", code: `export const x = 1;`, stops: ["TypeScript で書く"] },
  { rule: "ui-only/place", title: ".mjs", file: "src/data/x.mjs", code: `export const x = 1;`, stops: ["TypeScript で書く"] },
  { rule: "ui-only/place", title: "data/ の .tsx", file: "src/data/x.tsx", code: `export const x = 1;`, stops: [".tsx を置かない"] },
  { rule: "ui-only/place", title: "ui/lib/ の .tsx", file: "src/ui/lib/x.tsx", code: `export const x = 1;`, stops: [".tsx を置かない"] },
  { rule: "ui-only/place", title: "画面", file: screen, code: `export const x = 1;` },
  { rule: "ui-only/place", title: "部品", file: part, code: `export const x = 1;` },
  { rule: "ui-only/place", title: "ui/lib/", file: "src/ui/lib/x.ts", code: `export const x = 1;` },
  { rule: "ui-only/place", title: "ui/text/", file: "src/ui/text/x.ts", code: `export const x = 1;` },
  { rule: "ui-only/place", title: "ui/types.ts", file: "src/ui/types.ts", code: `export const x = 1;` },
  { rule: "ui-only/place", title: "ui/samples.ts", file: "src/ui/samples.ts", code: `export const x = 1;` },
  { rule: "ui-only/place", title: "app/", file: "src/app/x.ts", code: `export const x = 1;` },
  { rule: "ui-only/place", title: "data/", file: data, code: `export const x = 1;` },
  { rule: "ui-only/place", title: "main.tsx", file: "src/main.tsx", code: `export const x = 1;` },
  { rule: "ui-only/place", title: "型だけのファイル", file: "src/vite-env.d.ts", code: `export type X = 1;` },
  { rule: "ui-only/place", title: "src の外", file: "other/x.js", code: `export const x = 1;` },

  // ---- ui-only/no-module-state: ファイルの一番外に、変わる値を置かない
  { rule: "ui-only/no-module-state", title: "一番外の let", file: screen, code: `let n = 0;\nexport const up = () => ++n;`, stops: ["変わる値を置かない"] },
  { rule: "ui-only/no-module-state", title: "一番外の var", file: screen, code: `var n = 0;\nexport const up = () => ++n;`, stops: ["変わる値を置かない"] },
  { rule: "ui-only/no-module-state", title: "一番外の const", file: screen, code: `const n = 0;\nexport const get = () => n;` },
  { rule: "ui-only/no-module-state", title: "関数の中の let", file: screen, code: `export const up = () => { let n = 0; n += 1; return n; };` },

  // ---- ui-only/borrow: 見本を本物で使わない。ほかの画面の中身を借りない
  {
    rule: "ui-only/borrow",
    title: "画面が見本を読む",
    file: screen,
    code: `import { s } from "../../samples";\nexport const x = s;`,
    stops: ["見本を本物の処理や画面で使わない"],
  },
  {
    rule: "ui-only/borrow",
    title: "app/ が見本を読む",
    file: "src/app/x.ts",
    code: `import { s } from "../ui/samples";\nexport const x = s;`,
    stops: ["見本を本物の処理や画面で使わない"],
  },
  {
    rule: "ui-only/borrow",
    title: "ほかの画面の中身",
    file: screen,
    code: `import { B } from "../B/B";\nexport const x = B;`,
    stops: ["ほかの画面の中身を借りない"],
  },
  { rule: "ui-only/borrow", title: "ほかの画面の中身を出し直す", file: screen, code: `export { B } from "../B/B";`, stops: ["ほかの画面の中身を借りない"] },
  { rule: "ui-only/borrow", title: "ほかの画面の中身を全部出し直す", file: screen, code: `export * from "../B/B";`, stops: ["ほかの画面の中身を借りない"] },
  { rule: "ui-only/borrow", title: "同じ画面の中", file: screen, code: `import { Row } from "./Row";\nexport const x = Row;` },
  { rule: "ui-only/borrow", title: "部品", file: screen, code: `import { Button } from "../../parts/Button";\nexport const x = Button;` },
  {
    rule: "ui-only/borrow",
    title: ".stories.ts が見本を読む",
    file: "src/ui/screens/A/A.stories.ts",
    code: `import { s } from "../../samples";\nexport const x = s;`,
  },
  {
    rule: "ui-only/borrow",
    title: ".stories.ts がほかの画面を読む",
    file: "src/ui/screens/A/A.stories.ts",
    code: `import { B } from "../B/B";\nexport const x = B;`,
  },
  { rule: "ui-only/borrow", title: "samples.ts 自身", file: "src/ui/screens/A/samples.ts", code: `import { s } from "../../samples";\nexport const x = s;` },
  { rule: "ui-only/borrow", title: "app/ が画面を読む", file: app, code: `import { A } from "../../ui/screens/A/A";\nexport const x = A;` },

  // ---- ui-only/calc: 画面と部品では、かけ算・割り算・大小の比べをしない
  { rule: "ui-only/calc", title: "かけ算", file: screen, code: `export const a = (p: { n: number }) => p.n * 2;`, stops: ["「*」の計算"] },
  { rule: "ui-only/calc", title: "割り算", file: screen, code: `export const a = (p: { n: number }) => p.n / 2;`, stops: ["「/」の計算"] },
  { rule: "ui-only/calc", title: "余り", file: screen, code: `export const a = (p: { n: number }) => p.n % 2;`, stops: ["「%」の計算"] },
  { rule: "ui-only/calc", title: "べき乗", file: screen, code: `export const a = (p: { n: number }) => p.n ** 2;`, stops: ["「**」の計算"] },
  { rule: "ui-only/calc", title: "大小の比べ", file: screen, code: `export const a = (p: { n: number; max: number }) => p.n > p.max;`, stops: ["「>」の計算"] },
  { rule: "ui-only/calc", title: "数との比べ", file: screen, code: `export const a = (p: { n: number }) => p.n <= 5;`, stops: ["「<=」の計算"] },
  {
    rule: "ui-only/calc",
    title: "長さどうしのかけ算",
    file: screen,
    code: `export const a = (p: { list: string[] }) => p.list.length * 2;`,
    stops: ["「*」の計算"],
  },
  { rule: "ui-only/calc", title: "0や1との比べ", file: screen, code: `export const a = (p: { n: number }) => [p.n > 0, p.n >= 1, 0 < p.n, 1 <= p.n];` },
  {
    rule: "ui-only/calc",
    title: "長さや大きさとの比べ",
    file: screen,
    code: `export const a = (p: { list: string[]; e: HTMLElement }) => [p.list.length > 3, 200 < p.e.clientWidth];`,
  },
  {
    rule: "ui-only/calc",
    title: "長さを足した物との比べ",
    file: screen,
    code: `export const a = (p: { list: string[]; n: number }) => [p.list.length + p.n > 3, (p.list?.length || p.n) > 3, p.list?.length > 3];`,
  },
  { rule: "ui-only/calc", title: "足し算、引き算、同じかどうか", file: screen, code: `export const a = (p: { n: number }) => [p.n + 2, p.n - 2, p.n === 2];` },
  {
    rule: "ui-only/calc",
    title: "style と大きさの中",
    file: part,
    code: `export const A = (p: { n: number }) => <svg width={p.n * 2} viewBox={"0 0 " + p.n * 2} style={{ height: p.n / 2 + "px" }} />;`,
  },

  // ---- ui-only/no-words: 画面に出る文を app/ や data/ に書かない
  { rule: "ui-only/no-words", title: "ひらがな", file: "src/app/x.ts", code: `export const m = "ありません";`, stops: ["画面に出す文"] },
  { rule: "ui-only/no-words", title: "カタカナ", file: "src/app/x.ts", code: `export const m = "エラー";`, stops: ["画面に出す文"] },
  { rule: "ui-only/no-words", title: "漢字", file: data, code: `export const m = "失敗";`, stops: ["画面に出す文"] },
  { rule: "ui-only/no-words", title: "` の文字の中", file: "src/app/x.ts", code: "export const m = (n: number) => `${n}件あります`;", stops: ["画面に出す文"] },
  { rule: "ui-only/no-words", title: "理由の名前", file: "src/app/x.ts", code: 'export const m = (n: number) => [`not-found-${n}`, "too-long", 3];' },
  { rule: "ui-only/no-words", title: "日本語の注釈", file: "src/app/x.ts", code: `// 理由の名前だけを渡す\nexport const m = "too-long";` },

  // ---- テストのファイルは対象外（ui-rules.mjs の全部の決まり）
  { rule: "ui-only/globals", title: ".test.ts の中", file: "src/ui/lib/x.test.ts", code: `export const go = () => fetch("/x");` },
  {
    rule: "ui-only/calc",
    title: ".browser.test.tsx の中",
    file: "src/ui/screens/A/A.browser.test.tsx",
    code: `export const a = (p: { n: number }) => p.n * 2;`,
  },
  { rule: "ui-only/place", title: "決めていない場所の .test.ts", file: "src/utils/x.test.ts", code: `export const x = 1;` },

  // ---- onecoat/static-class: classは決まった文字列1つで書く
  {
    rule: "onecoat/static-class",
    title: "場合で切り替える class",
    file: part,
    code: `export const A = (p: { on: boolean }) => <div class={p.on ? "flex" : "hidden"} />;`,
    stops: ["決まった文字列1つ"],
  },
  {
    rule: "onecoat/static-class",
    title: "組み立てた class",
    file: part,
    code: "export const A = (p: { c: string }) => <div class={`flex ${p.c}`} />;",
    stops: ["決まった文字列1つ"],
  },
  {
    rule: "onecoat/static-class",
    title: "受け取った class",
    file: part,
    code: `export const A = (c: string) => <div class={c} />;`,
    stops: ["決まった文字列1つ"],
  },
  {
    rule: "onecoat/static-class",
    title: "かっこで包んだ文字",
    file: part,
    code: `export const A = () => <div class={"flex"} />;`,
    stops: ["決まった文字列1つ"],
  },
  { rule: "onecoat/static-class", title: "決まった文字列", file: part, code: `export const A = () => <div class="flex data-on:hidden" />;` },
  { rule: "onecoat/static-class", title: "名前.名前 の形", file: part, code: `export const A = (p: { class: string }) => <div class={p.class} />;` },
  { rule: "onecoat/static-class", title: "class でない属性", file: part, code: `export const A = (p: { on: boolean }) => <div title={p.on ? "a" : "b"} />;` },

  // ---- onecoat/known-vars: class の中の (--変数) は、ある物だけ
  {
    rule: "onecoat/known-vars",
    title: "無い変数",
    file: part,
    code: `export const A = () => <div class="w-(--nope)" />;`,
    stops: ["--nope という変数はありません"],
  },
  {
    rule: "onecoat/known-vars",
    title: "種類つきの無い変数",
    file: part,
    code: `export const A = () => <div class="bg-(color:--nope)" />;`,
    stops: ["--nope という変数はありません"],
  },
  {
    rule: "onecoat/known-vars",
    title: "無い変数が2つ",
    file: part,
    code: `export const A = () => <div class="w-(--nope) h-(--none)" />;`,
    stops: ["--nope という変数はありません", "--none という変数はありません"],
  },
  { rule: "onecoat/known-vars", title: "theme.css にある変数", file: part, code: `export const A = () => <div class="bg-(--color-page)" />;` },
  { rule: "onecoat/known-vars", title: "UI SDKが置く変数", file: part, code: `export const A = () => <div class="w-(--anchor-width) h-(--toast-height)" />;` },
  {
    rule: "onecoat/known-vars",
    title: "同じファイルの style で作った変数",
    file: part,
    code: `export const A = (p: { w: string }) => <div style={{ "--w": p.w }} class="w-(--w)" />;`,
  },
  { rule: "onecoat/known-vars", title: "変数を使わない class", file: part, code: `export const A = () => <div class="flex gap-2" />;` },
];

type Found = { message: string; code: string; filename: string };
let found: Found[] = [];
let dir = "";
const root = path.join(import.meta.dir, "..");
// 決まりの名前の一覧は、検査のファイル自身から読む（決まりを足してテストを忘れると、最後のテストが落ちる）
type Plugin = { meta: { name: string }; rules: Record<string, unknown> };
const load = async (file: string) => ((await import(path.join(import.meta.dir, file))) as { default: Plugin }).default;
const plugins = [await load("ui-rules.mjs"), await load("class-rules.mjs")];
const allRules = plugins.flatMap((p) => Object.keys(p.rules).map((r) => `${p.meta.name}/${r}`));
const where = (i: number, c: Case) => path.join(dir, `c${i}`, c.file);

beforeAll(() => {
  dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "onecoat-rules-")));
  cases.forEach((c, i) => {
    fs.mkdirSync(path.dirname(where(i, c)), { recursive: true });
    fs.writeFileSync(where(i, c), c.code + "\n");
  });
  const config = {
    jsPlugins: [path.join(root, "checks/ui-rules.mjs"), path.join(root, "checks/class-rules.mjs")],
    categories: { correctness: "off" },
    rules: Object.fromEntries(allRules.map((r) => [r, "error"])),
  };
  fs.writeFileSync(path.join(dir, "rc.json"), JSON.stringify(config));
  // class-rules.mjs は、動かした場所から theme.css を読む。だから、リポジトリの一番上で動かす
  const run = Bun.spawnSync([path.join(root, "node_modules/.bin/oxlint"), "-c", path.join(dir, "rc.json"), "-f", "json", dir], { cwd: root });
  const out = JSON.parse(run.stdout.toString()) as { diagnostics: Found[]; number_of_files: number };
  expect(out.number_of_files).toBe(cases.length);
  found = out.diagnostics;
});

afterAll(() => {
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

cases.forEach((c, i) => {
  test(`${c.rule}: ${c.stops ? "止まる" : "通る"} — ${c.title}`, () => {
    const [plugin, name] = c.rule.split("/");
    const messages = found.filter((d) => d.filename === where(i, c) && d.code === `${plugin}(${name})`).map((d) => d.message);
    const wanted = c.stops ?? [];
    expect(messages).toHaveLength(wanted.length);
    for (const part of wanted) expect(messages.some((m) => m.includes(part))).toBe(true);
  });
});

test("全部の決まりに「止まる」と「通る」が1つ以上ある", () => {
  for (const r of allRules) {
    expect([r, cases.some((c) => c.rule === r && c.stops)]).toEqual([r, true]);
    expect([r, cases.some((c) => c.rule === r && !c.stops)]).toEqual([r, true]);
  }
});
