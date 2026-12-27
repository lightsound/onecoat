# 見本アプリ（小さなトーナメント表）

Onecoatがキャンバスに映す相手。18番の決まり（`src/ui` 見た目、`src/app` 処理、`src/data` データ）で書いた小さなアプリ。
もとは `reference/app-template/`。データは作り物で、どこにもつながらない（`src/data/connection.ts`）。

- 画面: `/s/winter`（大会の表）、`/s/broken`（失敗の画面）、ほかの住所（見つからない画面）。
- 部品は、Onecoatのリポジトリの `node_modules` を使う。ここで `bun install` はしない。`package.json` は、部品だけのPRで別に足す（部品の検査の決まり）。
- Onecoat自身の確かめ（書式、検査、仕様）からは外してある。このアプリ用の決まりは `checks/rules.md`。

## まだ直していない所（`reference/README.md` の番号）
- 10: `ReportDialog.tsx` が、部品を通さずにUI SDKを直接呼んでいる。
- 16: 表の移動が自作のドラッグ。色や枠を、条件つきのclassで足している部品がある。
- 8の残り: アイコンの名前と絵の対応（`ui/design/icons.ts`）がまだ無い。
