// 借りる部品の検査。使い方: bun checks/parts-check.ts（比べる相手は origin/main。無ければ手元の main）
// 答えは3つ: 通った(0) / 許可が要る(2: 部品の変更だけ。人がOKしたらそのまま入れてよい) / 止めた(1: 直してから)
import { parse, walk } from "yuku";
import fs from "node:fs";
import { builtinModules } from "node:module";
import { execFileSync } from "node:child_process";
const root = process.argv[2] ?? ".";
process.chdir(root);
const git = (...a: string[]) => {
  try {
    return execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1e8 });
  } catch {
    return "";
  }
};
const base = git("rev-parse", "--verify", "-q", "origin/main").trim() || git("rev-parse", "--verify", "-q", "main").trim();
if (!base) {
  console.log("止めた\n  - 比べる相手の main が見つからない");
  process.exit(1);
}
const stop = new Set<string>(),
  ask = new Set<string>();
const J = (s: string) => {
  try {
    return (Bun as any).JSONC.parse(s || "{}");
  } catch {
    return null;
  }
};
// 名前が決まらない読み込みのうち、中身を見て認めた物（ファイルと、読み込む式の文字そのまま）。式が1文字でも変われば、また聞く。
// mirror/host.mjs: 映す相手のリポジトリに入っている Vite+ を、その場所から読む（3番。Onecoatの部品ではなく、相手の物を使うため）
const known = new Map([["mirror/host.mjs", "pathToFileURL(found.entry).href"]]);
const files = git("-c", "core.quotepath=off", "ls-files", "-co", "--exclude-standard")
    .trim()
    .split("\n")
    .filter((f) => f && !f.startsWith("reference/") && fs.existsSync(f)),
  read = (f: string) => fs.readFileSync(f, "utf8"),
  was = (f: string) => git("show", `${base}:${f}`);
const changed = new Set(
  [
    ...git("-c", "core.quotepath=off", "diff", "--name-only", base).trim().split("\n"),
    ...git("-c", "core.quotepath=off", "ls-files", "-o", "--exclude-standard").trim().split("\n"),
  ].filter(Boolean),
);
// 1 部品に関わる場所が main と違うか。違えば中身を言葉にして、人に聞く
const DEP = ["dependencies", "devDependencies", "optionalDependencies"];
let parts = 0,
  code = 0;
const declared = new Set<string>(),
  own = new Set<string>();
for (const f of files.filter((f) => /(^|\/)package\.json$/.test(f) && !/fixtures?\//.test(f))) {
  const p = J(read(f)),
    o = J(was(f)) ?? {};
  if (!p) {
    stop.add(`${f} が読めない`);
    continue;
  }
  if (p.name) own.add(p.name);
  for (const k of [...DEP, "peerDependencies"]) for (const n of Object.keys(p[k] ?? {})) declared.add(n);
  for (const k of DEP) {
    const a = o[k] ?? {},
      b = p[k] ?? {};
    for (const n of new Set([...Object.keys(a), ...Object.keys(b)]))
      if (a[n] !== b[n]) {
        if (!(n in b)) ask.add(`やめる: ${n}`);
        else {
          ask.add(n in a ? `替える: ${n} ${a[n]} → ${b[n]}` : `新しい部品: ${n} ${b[n]}`);
          if (!/^(\d+\.\d+\.\d+(-[\w.]+)?|workspace:.*|catalog:.*)$/.test(b[n])) stop.add(`${n} の版「${b[n]}」が1つに決まらない、またはnpm以外から取る形`);
        }
      }
  }
  for (const k of ["overrides", "resolutions", "patchedDependencies", "trustedDependencies", "catalog", "catalogs", "workspaces"])
    if (JSON.stringify(p[k]) !== JSON.stringify(o[k])) ask.add(`${f} の ${k} を変える`);
  for (const [n, s] of Object.entries<string>(p.scripts ?? {}))
    if (s !== o.scripts?.[n]) {
      if (/^(pre|post)?install$|^prepare$/.test(n)) stop.add(`${f}: 入れたときに動く ${n}`);
      for (const m of s.matchAll(/\b(?:bunx|npx|pnpm dlx|yarn dlx|bun x)\s+(?:-\S+\s+)*(\S+)/g))
        if (!fs.existsSync("node_modules/.bin/" + m[1])) stop.add(`${f} の ${n}: 入っていない道具 ${m[1]} をその場で取ってくる`);
    }
}
const L = (s: string) => Object.fromEntries(Object.values<any>(J(s)?.packages ?? {}).map((x) => [x[0], x]));
{
  const a = L(was("bun.lock")),
    b = fs.existsSync("bun.lock") ? L(read("bun.lock")) : {};
  if (was("bun.lock") && !fs.existsSync("bun.lock")) stop.add("控え bun.lock が消えている");
  for (const k in b) {
    const reg = typeof b[k][1] === "string" ? b[k][1] : "";
    if (/@(https?:|git|github:|file:)/.test(k) || (reg && !reg.startsWith("https://registry.npmjs.org/"))) {
      if (!a[k] || JSON.stringify(a[k]) !== JSON.stringify(b[k])) stop.add(`控え: ${k} をnpm以外から取る ${reg.slice(0, 50)}`);
    }
    if (!a[k]) ask.add(`控えに増える: ${k}`);
    else if (a[k].at(-1) !== b[k].at(-1)) stop.add(`控え: ${k} は同じ版なのに中身の印が違う`);
  }
  for (const k in a) if (!b[k] && Object.keys(b).length) ask.add(`控えから消える: ${k}`);
}
const WATCH =
  /(^|\/)(bunfig\.toml|\.npmrc|go\.(mod|sum|work)|pnpm-workspace\.yaml|package-lock\.json|yarn\.lock|\.yarnrc\.yml|\.gitignore|parts\.json)$|(^|\/)(patches|vendor)\/|\.patch$|^\.github\/|^checks\/(guard|parts-check)\.ts$/;
const PARTS = (f: string) => WATCH.test(f) || /(^|\/)(package\.json|bun\.lock)$/.test(f);
for (const f of changed) {
  if (WATCH.test(f)) ask.add(`${f} を変える`);
  if (PARTS(f)) parts++;
  else if (!/^(docs|reference)\/|\.md$/.test(f)) code++;
}
// 2 コードが読む物。形を読む道具で見るので、文章やコメントの中の文字には反応しない
const NODE = new Set(builtinModules);
const paths = ["tsconfig.json", "src/tsconfig.json"].flatMap((f) => Object.entries<any>(J(fs.existsSync(f) ? read(f) : "")?.compilerOptions?.paths ?? {}));
for (const [k, v] of paths) if ([v].flat().some((x: string) => /node_modules/.test(x))) stop.add(`tsconfig の ${k} が node_modules を直接指している`);
const spec = (f: string, s: string): void => {
  if (/^(https?:)?\/\//.test(s)) return void stop.add(`${f}: ネットから直接読む ${s.slice(0, 50)}`);
  if (/node_modules\//.test(s)) return void stop.add(`${f}: node_modules の中を直接読む`);
  if (/^(\.|\/|#|~\/|@\/|virtual:|node:|bun(:|$))/.test(s) || NODE.has(s.split("/")[0]!) || paths.some(([k]) => s.startsWith(k.replace(/\*$/, "")))) return;
  const n = s
    .split("/")
    .slice(0, s[0] === "@" ? 2 : 1)
    .join("/");
  if (!declared.has(n) && !own.has(n)) stop.add(`${f}: package.json に書いていない ${n} を読む`);
};
const str = (n: any): string | null =>
  n?.type === "Literal" && typeof n.value === "string"
    ? n.value
    : n?.type === "TemplateLiteral"
      ? n.quasis[0].value.raw + (n.expressions.length ? "\0" : "")
      : n?.type === "JSXExpressionContainer"
        ? str(n.expression)
        : null;
const URLs = /^(https?:)?\/\//;
const css = (f: string, s: string) => {
  s = s.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of s.matchAll(/@(import|plugin|config|reference)\s+(?:url\()?\s*["']?([^"')\s;]+)/g))
    spec(f, /^[\w@]/.test(m[2]!) || URLs.test(m[2]!) ? m[2]! : "./x");
  for (const m of s.matchAll(/url\(\s*["']?((?:https?:)?\/\/[^"')]+)/g)) spec(f, m[1]!);
};
for (const f of files.filter((f) => !f.startsWith("samples/"))) {
  if (/\.css$/.test(f)) css(f, read(f));
  else if (/\.html$/.test(f)) {
    const s = read(f).replace(/<!--[\s\S]*?-->/g, "");
    for (const m of s.matchAll(/<(script|iframe|link)\b[^>]*>/gi)) {
      if (m[1] === "link" && !/rel=["']?(stylesheet|modulepreload|preload)/i.test(m[0])) continue;
      const u = m[0].match(/(?:src|href)=["']?((?:https?:)?\/\/[^"'\s>]+)/);
      if (u) spec(f, u[1]!);
    }
  } else if (/\.(mdx|vue|svelte|astro)$/.test(f) && changed.has(f)) ask.add(`${f}: この検査では読めない種類のコード`);
  else if (/\.(wasm|node|dylib|so|dll|exe|tgz)$/.test(f) && changed.has(f)) stop.add(`${f}: 中身を読めない実行ファイル`);
  else if (/\.([mc]?[jt]sx?)$/.test(f)) {
    const s = read(f);
    let t: any;
    try {
      t = parse(s, { path: f, lang: /x$/.test(f) ? "tsx" : /[mc]?ts$/.test(f) ? "ts" : "jsx" } as any).program;
    } catch {
      stop.add(`${f} が読めない`);
      continue;
    }
    const req = new Set(["require"]);
    walk(t, {
      ImportDeclaration(n: any) {
        spec(f, n.source.value);
      },
      ExportNamedDeclaration(n: any) {
        if (n.source) spec(f, n.source.value);
      },
      ExportAllDeclaration(n: any) {
        spec(f, n.source.value);
      },
      ImportExpression(n: any) {
        const v = str(n.source);
        if (v === null && known.get(f) === s.slice(n.source.start, n.source.end)) return;
        if (v === null) ask.add(`${f}: 名前が決まらない読み込み`);
        else if (v.includes("\0") ? !/^\.\.?\//.test(v) : true) v.includes("\0") ? ask.add(`${f}: 名前が決まらない読み込み`) : spec(f, v);
      },
      VariableDeclarator(n: any) {
        if (n.init?.callee?.name === "createRequire" && n.id.name) req.add(n.id.name);
      },
      CallExpression(n: any) {
        const c = n.callee,
          a = str(n.arguments[0]);
        if ((req.has(c.name) || (req.has(c.object?.name) && c.property?.name === "resolve")) && a) spec(f, a);
        if (c.name === "importScripts" || c.name === "eval" || (c.property?.name === "createElement" && a === "script"))
          stop.add(`${f}: 後からコードを読み込む書き方`);
      },
      NewExpression(n: any) {
        const a = str(n.arguments[0]);
        if (n.callee.name === "Function") stop.add(`${f}: 後からコードを読み込む書き方`);
        if (/Worker$/.test(n.callee.name ?? "") && a && URLs.test(a)) spec(f, a);
      },
      JSXOpeningElement(n: any) {
        const g = n.name.name;
        if (!["script", "link", "iframe"].includes(g)) return;
        for (const x of n.attributes)
          if (["src", "href"].includes(x.name?.name)) {
            const v = str(x.value);
            if (v && URLs.test(v)) spec(f, v);
          }
      },
    } as any);
    if (changed.has(f) && !was(f) && (/@license|@preserve/.test(s) || (s.split("\n").some((l) => l.length > 3000) && !/\bd="/.test(s))))
      ask.add(`${f}: よそのコードを貼り付けたかもしれない`);
  }
}
if (parts && code && ask.size) stop.add("部品の変更とほかのコードが混ざっている。部品だけを先に分ける");
const show = (s: Set<string>) =>
  [...s]
    .slice(0, 12)
    .map((x) => "\n  - " + x)
    .join("") + (s.size > 12 ? `\n  ほか${s.size - 12}件` : "");
console.log(stop.size ? "止めた" + show(stop) : ask.size ? "許可が要る" + show(ask) : "通った");
process.exit(stop.size ? 1 : ask.size ? 2 : 0);
