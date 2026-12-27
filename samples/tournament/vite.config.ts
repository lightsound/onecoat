// 見本アプリの設定。Onecoatは、この設定を変えずに、外からこのアプリを起こす（3番）。
// lint は、このアプリ自身の確かめ（`vp check --no-fmt src`）。決まりは checks/rules.md、型も一緒に見る。Onecoatは、直すたびにこれを動かす。
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";
import lint from "./checks/lint.json" with { type: "json" };
export default defineConfig({
  plugins: [solid(), tailwindcss()],
  lint: { ...lint, jsPlugins: ["./checks/rules.mjs"], options: { typeAware: true, typeCheck: true } } as never,
});
