// 設定が先に何か書き出すアプリでも、起こす役が困らないことを見る
console.log("fixture config loaded");
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite-plus";
export default defineConfig({ plugins: [solid()] });
