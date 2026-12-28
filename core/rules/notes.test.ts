import { expect, test } from "bun:test";
import { tableOf, type Noted } from "./notes";
test("記録を、何を何秒で直したかが読める表にする", () => {
  const meta = {
    ai: "claude",
    model: "claude-opus-5-6",
    effort: "low",
    prompt: "fix-1",
    seconds: 3.14,
    usage: { input: 10, cacheWrite: 0, cacheRead: 5000, output: 47 },
  };
  const notes: Noted[] = [
    { at: "2026-12-28T01:00:00Z", id: "abcdefgh-1", note: { is: "ai", attempt: 1, kind: "fix", shown: ["src/Card.tsx"], ...meta } },
    { at: "2026-12-28T01:00:05Z", id: "abcdefgh-1", note: { is: "end", result: "done", seconds: 5.2, noticed: "横にはみ出している", unlooked: true } },
    { at: "2026-12-28T01:00:09Z", id: "abcdefgh-1", note: { is: "undo", result: "undone" } },
    {
      at: "2026-12-28T01:01:00Z",
      id: "ijklmnop-2",
      note: { is: "ai", attempt: 1, kind: "fix", shown: ["src/Card.tsx"], ...meta, ai: "stand-in", usage: null, stop: "AIからの質問: どれ？" },
    },
    { at: "2026-12-28T01:01:01Z", id: "ijklmnop-2", note: { is: "end", result: "failed", seconds: 0.5, why: "AIからの質問: どれ？" } },
    { at: "2026-12-28T01:01:02Z", id: "ijklmnop-2", note: { is: "undo", result: "kept" } },
  ];
  expect(tableOf(notes).split("\n")).toEqual([
    "2026-12-28T01:00:00Z  abcdefgh  AI 1回目  claude  claude-opus-5-6  考える量 low  指示 fix-1  3.1秒  トークン 5057  見せた物 src/Card.tsx",
    "2026-12-28T01:00:05Z  abcdefgh  直した  5.2秒  気づいた事: 横にはみ出している  見た目は確かめられず",
    "2026-12-28T01:00:09Z  abcdefgh  戻した",
    "2026-12-28T01:01:00Z  ijklmnop  AI 1回目  stand-in  claude-opus-5-6  考える量 low  指示 fix-1  3.1秒  トークン -  見せた物 src/Card.tsx  直さず: AIからの質問: どれ？",
    "2026-12-28T01:01:01Z  ijklmnop  直していない  0.5秒  AIからの質問: どれ？",
    "2026-12-28T01:01:02Z  ijklmnop  戻さずに残した",
  ]);
  expect(tableOf([])).toBe("");
});
