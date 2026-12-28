import { fileURLToPath } from "node:url";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";
import { lint } from "./checks/lint";
import { tasks } from "./checks/tasks";
export default defineConfig({
  lint: lint as never,
  run: { tasks },
  fmt: {
    printWidth: 160,
    ignorePatterns: ["dist*/**", "build/**", "reference/**", "samples/**", "src/data/mygo.ts", "checks/fallow/**", "**/*.md", "**/*.yml", "**/*.mjs"],
  },
  plugins: [solid(), tailwindcss()],
  resolve: { alias: { "@tool/stage": fileURLToPath(new URL("./stage", import.meta.url)) } },
  optimizeDeps: { exclude: ["@ui-sdk/core"] },
});
