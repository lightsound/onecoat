import { expect, test } from "bun:test";
import { Effect } from "effect";
import { screenLook, type Bad } from "./look";
const run = <A>(e: Effect.Effect<A>) => Effect.runPromise(e);
/** 順に決まった答えを返す、にせの窓 */
const fake = (answers: readonly (readonly Bad[] | null)[]) => {
  let i = 0;
  return screenLook(() =>
    Effect.sync(() => {
      const bad = answers[i++] ?? null;
      return bad === null ? null : { bad, files: [] };
    }),
  );
};
/** 画面ごとに、使っているファイルと、順に返す答えを決めた、にせの窓。聞かれた画面を asked に残す */
const screens = (all: Record<string, { files: readonly string[]; answers: readonly (readonly Bad[] | null)[] }>) => {
  const asked: string[] = [];
  const at = new Map<string, number>();
  const look = screenLook((path) =>
    Effect.sync(() => {
      asked.push(path);
      const i = at.get(path) ?? 0;
      at.set(path, i + 1);
      const bad = all[path]?.answers[i] ?? null;
      return bad === null ? null : { bad, files: all[path]?.files ?? [] };
    }),
  );
  return { look, asked };
};
const want = { file: "src/A.tsx", print: "p" };
const wide: Bad = { revert: false, why: "横にはみ出している" };
const dead: Bad = { revert: true, why: "押せない: button「入る」" };
test("元からある問題は言わない。増えた問題だけを言う", async () => {
  const look = fake([[wide], [wide], [wide, dead]]);
  await run(look.before("/a"));
  expect(await run(look.after("/a", want))).toBeNull();
  expect(await run(look.after("/a", want))).toEqual({ revert: true, why: dead.why });
});
test("戻すべき問題が無ければ、見せるだけの問題として言う", async () => {
  const look = fake([[], [wide]]);
  await run(look.before("/a"));
  expect(await run(look.after("/a", want))).toEqual({ revert: false, why: wide.why });
});
test("調べられなかったとき、直す前を覚えていない画面では、調べられなかったと言う", async () => {
  const none = fake([null, [dead]]);
  await run(none.before("/a"));
  expect(await run(none.after("/a", want))).toBe("cannot");
  // 直す前を覚えていない画面は、聞きもしない
  const other = fake([[], [dead]]);
  await run(other.before("/a"));
  expect(await run(other.after("/b", want))).toBe("cannot");
});
test("直したファイルを使っているほかの画面も調べ、どの画面かを添えて言う。使っていない画面は聞かない", async () => {
  const { look, asked } = screens({
    "/a": { files: ["src/A.tsx"], answers: [[], []] },
    "/b": { files: ["src/A.tsx", "src/B.tsx"], answers: [[], [dead]] },
    "/c": { files: ["src/C.tsx"], answers: [[]] },
  });
  await run(look.before("/a", ["/b", "/c"]));
  expect(await run(look.after("/a", want, ["/b", "/c"]))).toEqual({ revert: true, why: `ほかの画面（/b）: ${dead.why}` });
  expect(asked).toEqual(["/a", "/b", "/c", "/a", "/b"]);
});
test("指した画面で戻すべき問題が出たら、ほかの画面は聞かない", async () => {
  const { look, asked } = screens({
    "/a": { files: ["src/A.tsx"], answers: [[], [dead]] },
    "/b": { files: ["src/A.tsx"], answers: [[], [dead]] },
  });
  await run(look.before("/a", ["/b"]));
  expect(await run(look.after("/a", want, ["/b"]))).toEqual({ revert: true, why: dead.why });
  expect(asked).toEqual(["/a", "/b", "/a"]);
});
test("ほかの画面を調べられなくても、指した画面の結果で進める。ほかの画面に元からある問題は言わない", async () => {
  const { look } = screens({
    "/a": { files: ["src/A.tsx"], answers: [[], [wide]] },
    "/b": { files: ["src/A.tsx"], answers: [[], null] },
    "/c": { files: ["src/A.tsx"], answers: [[dead], [dead]] },
  });
  await run(look.before("/a", ["/b", "/c"]));
  expect(await run(look.after("/a", want, ["/b", "/c"]))).toEqual({ revert: false, why: wide.why });
});
test("指した画面の直す前を調べられなかったら、調べられなかったと言い、ほかの画面も聞かない", async () => {
  const { look, asked } = screens({ "/a": { files: [], answers: [null] }, "/b": { files: ["src/A.tsx"], answers: [[], [dead]] } });
  await run(look.before("/a", ["/b"]));
  expect(await run(look.after("/a", want, ["/b"]))).toBe("cannot");
  expect(asked).toEqual(["/a", "/b"]);
});
test("ほかの画面は、並びの先頭から3枚まで調べる", async () => {
  const one = { files: ["src/A.tsx"], answers: [[], []] };
  const { look, asked } = screens({ "/a": one, "/b": one, "/c": one, "/d": one, "/e": one });
  const others = ["/b", "/c", "/d", "/e"];
  await run(look.before("/a", others));
  expect(await run(look.after("/a", want, others))).toBeNull();
  expect(asked).toEqual(["/a", "/b", "/c", "/d", "/a", "/b", "/c", "/d"]);
});
