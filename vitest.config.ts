import { fileURLToPath } from "node:url";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vite-plus";
import { mirrorEdit, mirrorUp } from "./checks/mirror-commands";
export default defineConfig({
  plugins: [solid(), tailwindcss()],
  resolve: { alias: { "@tool/stage": fileURLToPath(new URL("./stage", import.meta.url)) } },
  optimizeDeps: { exclude: ["@ui-sdk/core"], include: ["solid-js", "@solidjs/web", "marked"] },
  server: { fs: { allow: [".."] } },
  test: {
    include: ["src/**/*.browser.test.tsx"],
    // テストのファイルを、同時に動かさない。映すアプリ（checks/mirror-commands.ts）は1つを皆で使い、ファイルを直したり戻したりするので、
    // 同時に動くと、あるテストが直したファイルを、別のテストが待っている間に元へ戻してしまう（2026-12-27、「直して保存すると画面が変わる」がときどき落ちた原因）
    fileParallelism: false,
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: playwright({ launchOptions: { executablePath: process.env.CHROMIUM, args: process.platform === "linux" ? ["--no-sandbox"] : [] } }),
      viewport: { width: 400, height: 800 },
      instances: [{ browser: "chromium" }],
      // 画面のテストから呼ぶ、機械の側の命令（映すアプリを本当に起こす、ファイルを本当に直す）
      commands: { mirrorUp: () => mirrorUp(), mirrorEdit: () => mirrorEdit() },
    },
  },
});
