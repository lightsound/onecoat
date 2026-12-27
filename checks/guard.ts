// Bunが入れる直前に呼ぶ番人。main の控えに無い物は入れさせない。人がOKした回だけ、人が自分で PARTS_OK=名前@版,名前@版 を付けて入れる
import { execFileSync } from "node:child_process";
const show = () => {
  for (const b of ["origin/main", "main"])
    try {
      return execFileSync("git", ["show", `${b}:bun.lock`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    } catch {}
  return "{}";
};
export const scanner = {
  version: "1",
  async scan({ packages }: any) {
    const L = (Bun as any).JSONC.parse(show());
    const ok = new Set(Object.values<any>(L.packages ?? {}).map((x) => x[0]));
    for (const x of (process.env.PARTS_OK ?? "").split(",")) if (x) ok.add(x);
    return packages
      .filter((p: any) => !ok.has(p.name + "@" + p.version))
      .map((p: any) => ({ level: "fatal", package: p.name, url: null, description: `まだ許可していない ${p.name}@${p.version}。人に聞く` }));
  },
};
