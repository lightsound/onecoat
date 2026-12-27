import { defineConfig } from "mygo-cli";
export default defineConfig({
  name: "Onecoat",
  identifier: "dev.local.onecoat",
  version: "0.0.1",
  main: "./shell",
  buildCommand: "bunx vp build",
  frontendDist: "dist",
  bindings: "src/data/mygo.ts",
});
