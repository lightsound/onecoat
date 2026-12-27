// 見本アプリの設定。Onecoatは、この設定を変えずに、外からこのアプリを起こす（3番）。
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";
export default defineConfig({ plugins: [solid(), tailwindcss()] });
