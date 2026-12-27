import type { Ask, FileNode } from "./types";
export const asks: Ask[] = [
  {
    id: "a1",
    asked: "ボタンをもう少し丸く",
    state: "done",
    said: "**角丸**を `8px` から `12px` にしました。\n\n- 使っている画面: 3枚\n- [詳しく](https://example.com/a)",
    screens: ["Bracket", "Home"],
  },
  { id: "a2", asked: "表の余白を広げて", state: "thinking", said: "", screens: [] },
];
export const files: FileNode[] = [
  {
    path: "src/ui",
    name: "ui",
    screens: [],
    children: [
      { path: "src/ui/screens/Bracket", name: "Bracket.tsx", screens: ["Bracket"] },
      { path: "src/ui/parts/Button", name: "Button.tsx", screens: ["Bracket", "Home"] },
    ],
  },
];
