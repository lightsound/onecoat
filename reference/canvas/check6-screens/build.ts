// 画面と部品を、1ファイルずつJavaScriptにする（まとめない）。つながりはアプリがimportから読む
import { transform } from "@solidjs/compiler";
import { Glob } from "bun";
const out = process.argv[2]!, ts = new Bun.Transpiler({ loader: "ts", target: "browser" });
// 部品の一番外側の要素に、どのファイルの部品かの印を付ける。撮るときに、部品の場所を知るため
const mark = (p: string, s: string) => p.startsWith("src/") ? s.replace(/(_\$template\(`<)(\w+)/g, `$1$2 data-f=${p.slice(4).replace(/\.tsx?$/, "")}`) : s;
const js = async (p: string) => { const t = await Bun.file(p).text(); return mark(p, ts.transformSync(p.endsWith("x") ? transform(t, { filename: p, moduleName: "@solidjs/web", generate: "dom" }).code : t)); };
for (const f of new Glob("**/*").scanSync("src")) await Bun.write(`${out}/src/${f.replace(/\.tsx?$/, ".js")}`, /\.tsx?$/.test(f) ? await js("src/" + f) : await Bun.file("src/" + f).text());
await Bun.write(`${out}/stage.js`, await js("stage.tsx"));
const r = await Bun.build({ entrypoints: ["vendor.ts"], minify: true, target: "browser", conditions: ["browser"], define: { "process.env.NODE_ENV": '"production"' } });
if (!r.success) { console.error(r.logs); process.exit(1); }
await Bun.write(`${out}/vendor.js`, await r.outputs[0]!.text());
