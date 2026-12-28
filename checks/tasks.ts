// 確かめは全部ここ。1つの命令 `vp run check` で、変わった所だけを動かす
const steps = {
  contract: "bun checks/gen-go.ts --check",
  bindings: "bun checks/bindings.ts --check",
  specs: "bun checks/specs.ts",
  style: "vp check",
  "types:page": "tsc -p src",
  "types:stage": "tsc -p stage",
  "types:core": "effect-tsgo tsc -p core",
  "test:core": "bun test ./core ./stage ./src/ui/lib ./src/app ./src/data ./contract ./mirror ./checks",
  "test:page": "vp test run",
  // 確かめ用のコード（印 selftest）も一緒に見る。印なしの形（配るアプリ）が組み立てられることは、contract/shell.test.ts の go run が見る
  "go:lint": "golangci-lint run --allow-parallel-runners --build-tags selftest ./shell/...",
  "go:test": "go test -race -timeout 30s -tags selftest ./shell/...",
  whole: "bun checks/whole.ts",
};
// 部品の検査は、gitの今の状態とmainを見比べる。ファイルだけでは決まらないので、控えを使わず毎回動かす
const parts = { command: "bun checks/parts.ts", cache: false as const };
// 使っていないコード、重なったコード、込み入りすぎたコード、箱の間の読み込み（Fallow。設定と例外は .fallowrc.jsonc）。
// 古い借りの控え（checks/fallow/）が、mainの控えより増えていないかも見るので、控えを使わず毎回動かす。
// ここでは数だけを出す。落ちたら `fallow` とだけ打つと、どのファイルの何行目かが出る
const fallow = {
  command: "fallow --quiet --summary --fail-on-stale-baseline --fail-on-baseline-growth --baseline-base origin/main",
  cache: false as const,
};
// Macでは、Goの道具が読むファイルをVite+が見張れないおそれがある（本人は知らせない）。Goに関わる確かめは、見る物を手で書く
const go = { input: [{ auto: true as const }, "shell/**", "contract/**", "go.mod", "go.sum", ".golangci.yml"] };
const usesGo = new Set(["go:lint", "go:test", "bindings", "contract", "test:core"]);
// 窓を開く確かめは、Vite+の見張り役が付くとLinuxで窓が落ちる。見張らせず、見る物を全部手で書く
const whole = {
  input: [
    "src/**",
    "core/**",
    "contract/**",
    "shell/**",
    "stage/**",
    "mirror/**",
    "checks/whole.ts",
    "index.html",
    "package.json",
    "bun.lock",
    "go.mod",
    "go.sum",
    "vite.config.ts",
  ],
  output: [],
};
export const tasks = {
  ...Object.fromEntries(
    Object.entries(steps).map(([k, command]) => [
      k,
      { command, cache: { untrackedEnv: ["CHROMIUM", "DISPLAY", "GOFLAGS"], ...(usesGo.has(k) ? go : {}), ...(k === "whole" ? whole : {}) } },
    ]),
  ),
  parts,
  fallow,
  check: { command: "echo ok", cache: false as const, dependsOn: [...Object.keys(steps), "parts", "fallow"] },
};
