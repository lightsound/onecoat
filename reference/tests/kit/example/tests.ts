import { test } from "../kit/test";
export default [
  test("借りてから2週間たつと、返す日を過ぎたと知らせる", async (t) => { await t.press("海の図鑑"); await t.press("借りる"); t.see("借りています"); await t.happen("twoWeeks"); t.see("返す日を過ぎています"); t.can("返却ポストに入れた"); }),
  test("ほかの人が先に借りたら、借りられない", async (t) => { await t.press("海の図鑑"); await t.press("借りる", "taken"); t.see("ほかの人が先に借りました"); t.can("借りる"); }),
  test("返して、図書館が受け取ると終わる", async (t) => { await t.press("海の図鑑"); await t.press("借りる"); await t.press("返却ポストに入れた"); t.see("本棚"); await t.never("twoWeeks"); await t.happen("arrived"); await t.press("海の図鑑"); t.see("返しました"); }),
];
