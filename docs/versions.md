# 部品と道具の版

実験で一緒に動いた組み合わせ。**ここに載っていることは、入れてよいという許可ではない。** 許可は、段階の始めに見せた一覧に、持ち主がチャットでOKしたとき（20番の変更、`decisions/changes.md`）。
版は `^` を付けず1つに固定する。出て7日たっていない版は入れない（2026-12-24の時点で、Solid 2.0.6 は4日、UI SDK beta.26 は6日だった）。入れる日にもう一度数える。

## 段階1で入れる物（骨組み `reference/skeleton/package.json`）
**許可済み（2026-12-27）。下の版ではなく、7日待たずに、入れる日の最新版で入れて固定する**（`decisions/changes.md`）。下の版は、試作で一緒に動いた組み合わせの記録として残す。最新版でうまく動かないときに見比べる。「組」の部品は版をそろえる。

| 部品 | 版 | 何をする物 | 関係する決定 |
|---|---|---|---|
| bun、@types/bun | 1.5.0 | 本体を動かす | 1 |
| effect、@effect/platform-bun（組） | 4.2.2 | 途中で止める、片づける | 1 |
| @effect/tsgo | 0.79.0 | Effectの使い方の間違いを型の確認で見つける | 1 |
| typescript | 7.1.2 | 型 | 1 |
| solid-js、@solidjs/web（組） | 2.0.6 | 画面 | 2 |
| @solidjs/compiler、@solidjs/vite-plugin | 2.0.5、3.0.1 | Solidの変換 | 2、22 |
| @ui-sdk/solid（@ui-sdk/core と組） | 0.1.0-beta.26 | 部品の土台 | 7 |
| tailwindcss、@tailwindcss/vite（組） | 4.3.5 | スタイル | 6 |
| @shadcn/lint、eslint-plugin-better-tailwindcss | 0.2.5、4.12.0 | スタイルの検査 | 6 |
| vite-plus | 1.12.0 | 画面をまとめる、検査を動かす | 3、22 |
| vitest、@vitest/browser-playwright（組）、playwright | 5.1.2、1.63.0 | 本物のブラウザの中でのテスト | 11 |
| fast-check | 5.0.1 | 順番を混ぜるテスト | 11 |
| yuku | 0.30.2 | コードの形を読む（部品の検査と、試し） | 21 |
| @ui-sdk/core | 0.1.0-beta.26 | 骨組みの長い一覧が直に使っているのに、骨組みの `package.json` に書き忘れていた | 7 |
| marked、remend | 18.4.4、1.5.3 | AIの文を読む | 22 |
| mygo-cli、mygo-runtime、Goの github.com/egoist/mygo | 1.0.0-beta.15 | 外枠 | 2 |
| @webgpu/types | 0.1.74 | WebGPUの型だけ | 2 |

**入れた版（2026-12-27、`package.json` と `go.mod` が正本）。** 上の表と違うのは4つだけで、ほかは上の表の版がその日の最新だった。
| 部品 | 試作の版 | 入れた版 |
|---|---|---|
| mygo-cli、mygo-runtime、Goの github.com/egoist/mygo | 1.0.0-beta.15（中を直した物） | 1.0.0-beta.17（中を直していない物） |
| @effect/tsgo | 0.79.0 | 0.80.0 |
| playwright | 1.63.0 | 1.66.1 |
| yuku | 0.30.2 | 0.31.0 |

この組み合わせで、Linuxで全部の確かめ（12個）が通った。Macでは未確認。

「設計メモに名前がなく、骨組みに入っている物」は、@effect/platform-bun、@solidjs/compiler、@solidjs/vite-plugin、@tailwindcss/vite、@types/bun、@vitest/browser-playwright、playwright、@webgpu/types、@effect/tsgo。どれも決めた物を動かすための付き物だが、許可をもらうときに分けて見せる。

## 本体をまとめる命令（Bun 1.5.0 の `bun build --help` で確かめた、2026-12-27）
- 1ファイルにまとめる（普通のBunを同梱する形）: `bun build --compile core/main.ts --outfile 出力`
- 機械語まで事前に作る（事前コンパイル。Bun 1.5 では「実験的」の印つき）: `bun build --compile --aot core/main.ts --outfile 出力`
- どちらも、GitHubが貸すMacで起きて動いた（M-3）。OSごとに作る。

## Macに入れる道具（入れる前に人に聞く）
git、gh（段階0から要る）、Bun 1.5、Go 1.27（骨組みは 1.27.3 以上。実験は 1.27.5）、golangci-lint 2.14.0、Appleの開発道具（Command Line Tools。`go test -race` に要る）、Node 22.18以上（Vite+が要る）、Chromium。すでにある物は入れ直さない。Claude Codeは、`claude -p` を使える版（実験は 2.1.356 と 2.1.358）。

## あとの段階で足す物（そのとき許可をもらう）
| 段階 | 部品 | 版 | 関係する決定 |
|---|---|---|---|
| 2 | magic-string（書き換え） | 1.5.3 | 21 |
| 4 | @iconify/tailwind4、@iconify-json/lucide、@fontsource-variable/inter | 入れる日に決める | 23 |
| 2（見本アプリが使う） | @solidjs/router | 2.0.1 | 9、18 |
| 5 | axe-core（読みにくい色など） | 4.14.1 | 11 |
| 6 | spacetimedb、ws（本番につなぐ役。試作では spacetimedb の中のコードも写して使った） | 2.19.0、入れる日に決める | 10 |

**2026-12-27: `@solidjs/router` 2.0.1 と `magic-string` 1.5.3 は、持ち主が「入れてよい」と答え、入れて版を固定した**（どちらも、その日の最新版で、この表の版と同じ）。`magic-string` 1.5.3 は、もう入れてある部品（Tailwind、Vitest）が中で使っていたので、新しく外から取った物は `@solidjs/router` だけ（中で使う物は無い）。

**2026-12-27: `axe-core` 4.14.1 は、持ち主がカードで「3つともおすすめどおり」と答え（Q33の3）、入れて版を固定した**（2026-11-16に出た版で、その日の最新版。ほかの部品を連れてこない）。見つけた物は、戻さずに見せるだけに使う。

「関係する決定」は、使い道の番号。部品そのものが許可済みという意味ではない（magic-string、axe-core、@solidjs/router、@iconify なども、入れるときに聞く）。

tsrs は足さない。映すリポジトリのVite+に入っている物を使う（実験は 7.1.0）。
cobracketで使う部品の版は、cobracketに入っている物に合わせる。

**2026-12-27: `fallow` 4.1.0 は、持ち主が「fallowは大事なので必ず入れてください。設定は最も厳しく」と言い（Q34）、入れて版を固定した。** 使っていないコード、重なったコード、込み入りすぎたコードを見つける道具（11、18番の検査を補う。画面にも本体にも入らない）。4.1.0 は入れた日に出た版（出て8時間）で、7日の決まりより新しい。版は、段階1の部品のときの持ち主の答え（「最新版で入れてください」）にならって調整役が決め、持ち主に伝える。不具合が出たら 4.0.1（3日前の版）に下げてよい。作者のGitHubから自動で出された印（provenance）が付いていることは見た。連れてくる物は `detect-libc` 2.1.2（もう入っていた）と、OSごとの実行ファイル `@fallow-cli/*` 4.1.0。

**2026-12-27: テストだけが使う部品3つ（`vitest`、`@vitest/browser-playwright`、`fast-check`）を、`package.json` の `devDependencies`（開発用の一覧）に移した。** 版は変えていない。Fallowの決まり（テストだけが使う部品は、開発用の一覧に置く）に合わせた。入る物は同じ。

**2026-12-28: 作る、確かめるためだけの部品10個を、`devDependencies` に移した（持ち主の頼み）。** `@effect/tsgo`、`@shadcn/lint`、`@types/bun`、`@webgpu/types`、`bun`、`eslint-plugin-better-tailwindcss`、`fallow`、`mygo-cli`、`playwright`、`typescript`。版は変えていない。入る物も同じ。分け方は実際の使われ方で決めた: 配るアプリに入る物（`checks/pack.ts` が包む物と、本体や画面が読む物）は `dependencies` に残した。`@solidjs/vite-plugin`、`@tailwindcss/vite`、`@solidjs/compiler` は組み立ての道具だが、見本アプリを映すためにアプリに入るので残した。`bun` は、配るアプリでは本体が1つのファイルにまとめられていて使わないので、開発用にした（1番の逃げ道「普通のBunを同梱」を使うことになったら戻す）。
