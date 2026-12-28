import { expect, test } from "bun:test";
import * as fc from "fast-check";
import { afterCrash, swap, type Files } from "./gate";
/** メモリの中のファイル置き場。step ごとに、割り込み（人の保存）を差し込める */
function memory(first: string | null) {
  const tmps = new Map<string, string>();
  let file = first;
  let clock = 0;
  const saves = new Map<number, string>();
  const humanSaved: string[] = [];
  /** 門がファイルに触るたびに、その直前に、予定していた人の保存を入れる */
  const tick = () => {
    const save = saves.get(clock++);
    if (save !== undefined) {
      file = save;
      humanSaved.push(save);
    }
  };
  const files: Files = {
    read: () => {
      tick();
      return file;
    },
    readTmp: (t) => tmps.get(t) ?? null,
    putTmp: (t, c) => {
      if (c === null) tmps.delete(t);
      else tmps.set(t, c);
    },
    exchange: (_f, t) => {
      tick();
      const mine = tmps.get(t) ?? null;
      if (file === null) tmps.delete(t);
      else tmps.set(t, file);
      file = mine;
    },
    removeTmp: (t) => void tmps.delete(t),
    listTmps: () => [...tmps.keys()],
  };
  return { files, now: () => file, tmp: (t: string) => tmps.get(t) ?? null, saveAt: (at: number, text: string) => saves.set(at, text), humanSaved };
}
/** 直し（new）を表に入れ替えた所で落ちた形。元の中身は一時ファイルに押し出されている */
function pushedOut(start: string) {
  const m = memory(start);
  m.files.putTmp("t", "new");
  m.files.exchange("a.tsx", "t");
  return m;
}
test("中身が読んだ時のままなら、入れ替える。元の中身は一時ファイルに残る", () => {
  const m = memory("old");
  expect(swap(m.files, "a.tsx", "old", "new", "t")).toBe("ok");
  expect(m.now()).toBe("new");
  expect(m.tmp("t")).toBe("old");
});
test.each([
  { name: "読んだ時と違っていたら、触らない", start: "human", saves: [] },
  // 0 = 最初の確かめ、1 = 入れ替えの直前
  { name: "確かめてから入れ替えるまでの間に人が保存したら、人の物を表に戻す", start: "old", saves: [1] },
])("$name", ({ start, saves }) => {
  const m = memory(start);
  for (const at of saves) m.saveAt(at, "human");
  expect(swap(m.files, "a.tsx", "old", "new", "t")).toBe("no");
  expect(m.now()).toBe("human");
});
test("新しいファイルを作る、ファイルを消す", () => {
  const made = memory(null);
  expect(swap(made.files, "a.tsx", null, "new", "t")).toBe("ok");
  expect(made.now()).toBe("new");
  const gone = memory("old");
  expect(swap(gone.files, "a.tsx", "old", null, "t")).toBe("ok");
  expect(gone.now()).toBeNull();
});
test("いつ、何回、人が保存しても、人の一番新しい保存は消えない。okと言ったときだけ、直しが入っている", () => {
  fc.assert(
    fc.property(fc.uniqueArray(fc.integer({ min: 0, max: 8 }), { maxLength: 4 }), (moments) => {
      const m = memory("old");
      moments.forEach((at, i) => m.saveAt(at, `human${i}`));
      const said = swap(m.files, "a.tsx", "old", "new", "t");
      const last = m.humanSaved.at(-1);
      if (said === "ok") return m.now() === "new" && m.humanSaved.length === 0;
      // 人が保存したなら、その一番新しい物が表にある。門の直しは表に残らない
      if (last === undefined) return false;
      return m.now() === last;
    }),
  );
});
test("落ちたあと: 入れ替える前なら「入っていない」、入れ替えたあとなら「入っている」", () => {
  const before = memory("old");
  before.files.putTmp("t", "new");
  expect(afterCrash(before.files, "a.tsx", "old", "new", "t")).toEqual({ is: "not" });
  const none = memory("old");
  expect(afterCrash(none.files, "a.tsx", "old", "new", "t")).toEqual({ is: "not" });
  const after = pushedOut("old");
  expect(afterCrash(after.files, "a.tsx", "old", "new", "t")).toEqual({ is: "entered" });
  expect(after.now()).toBe("new");
});
test("落ちたあと: 新しく作ったファイルは、今あるかで決める", () => {
  expect(afterCrash(memory("new").files, "a.tsx", null, "new", "t")).toEqual({ is: "entered" });
  expect(afterCrash(memory(null).files, "a.tsx", null, "new", "t")).toEqual({ is: "not" });
});
test("落ちたあと: 人の保存を押し出したまま落ちていたら、人の物を表に戻す", () => {
  const m = pushedOut("human");
  // 表は直し（new）、一時ファイルには人の保存（human）。読んだ時の中身は old
  expect(afterCrash(m.files, "a.tsx", "old", "new", "t")).toEqual({ is: "not" });
  expect(m.now()).toBe("human");
});
test("落ちたあと: どちらが新しいか決められないときは、捨てずに取っておく", () => {
  const m = memory("later");
  m.files.putTmp("t", "human");
  expect(afterCrash(m.files, "a.tsx", "old", "new", "t")).toEqual({ is: "unsure", kept: "human" });
  expect(m.now()).toBe("later");
});
