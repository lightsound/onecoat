import { defineConfig } from "mygo-cli";
// アプリに包むとき（checks/pack.ts）だけ、用意した物（本体、起こす役、見本アプリ、部品）を中に入れる
const pack = process.env["ONECOAT_PACK"];
export default defineConfig({
  name: "Onecoat",
  identifier: "dev.local.onecoat",
  version: "0.0.1",
  main: "./shell",
  buildCommand: "bunx vp build",
  frontendDist: "dist",
  bindings: "src/data/mygo.ts",
  // 包んだアプリは、Macの決まりで暗号なしの通信を断られる。映すアプリは自分のMacの中（x.localhost）で待つので、そこだけ通す
  macos: {
    infoPlist: {
      NSAppTransportSecurity: {
        NSAllowsLocalNetworking: true,
        NSExceptionDomains: { localhost: { NSExceptionAllowsInsecureHTTPLoads: true, NSIncludesSubdomains: true } },
      },
    },
  },
  resources: pack ? ["core", "mirror", "sample", "node_modules"].map((name) => `${pack}/${name}`) : [],
});
