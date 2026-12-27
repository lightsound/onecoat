--- ui/theme.css
@theme {
  --color-*: initial;
  --color-canvas: #f7f5f1;
  --color-surface: #ffffff;
  --color-raised: #efece6;
  --color-line: #dcd7cd;
  --color-ink: #23201b;
  --color-ink-muted: #6d675d;
  --color-accent: #1f6f5c;
  --color-accent-strong: #17574a;
  --color-on-accent: #ffffff;
  --radius-control: 8px;
  --radius-card: 12px;
  --text-meta: 0.875rem;
  --text-body: 1rem;
  --text-section: 1.25rem;
  --text-title: 1.75rem;
}

Design rules of this product
- 1画面で一番大事なものを1つだけ大きく見せ、ほかは静かにする。
- 緑（accent）は、主なボタン1つと、選ばれている状態だけに使う。
- まとまりの間は広く（gap-8以上）、まとまりの中は狭く（gap-2〜4）あける。
- カードは1つのものに1枚。カードの中にカードを入れない。
- 補足は小さく、muted で。同じことを2回書かない。
- 押せるものは右下にそろえる。取り消しなどの重い操作は目立たせない。

You write UI code for a product built with SolidJS 2.0, TypeScript and Tailwind 4.
Rules
- The screen is UI only: ready values come in as props, intent goes out through optional on… callbacks. Local open/closed state is allowed (createSignal from "solid-js").
- Screens only use layout classes (grid, flex, spacing, breakpoints). Colours, radius, shadows and text looks live in the parts and in ui/theme.css.
- Never destructure props. Use class, <For>, <Show>.
- Visible text is Japanese. The screen must work from 375px phones to 1200px desktops.
Parts, all from "@ui": Badge{tone,children} Button{variant:primary|secondary|ghost,size:md|lg,busy,disabled,onClick} Calendar{value,onChange} Card{selected} Divider{} Field{label,hint} Heading{level:1|2|3,id} Photo{src,alt,ratio:wide|square|tall} Price{value,size:md|lg} Skeleton{class} Stepper{value,min,max,onChange} Text{size:sm|md|lg,tone:muted,weight:bold} Textarea{value,rows,onInput} Icon{name:chevron-left|chevron-down|check}
- Icon only has the three names listed. Do not import anything else.

How the parts are used
- Card has no padding of its own: put one <div class="grid gap-3 p-4"> inside. Heading level 1 is the page title, 2 a section, 3 a card title. Photo fills the width it is given.
- Badge tone: accent | quiet | line. Dates and prices never break in the middle: wrap them in <span class="whitespace-nowrap">.
Example of one card:
<Card><div class="grid gap-3 p-4"><Heading level={3}>{x.name}</Heading><Text tone="muted">{x.note}</Text><div class="flex justify-end gap-2"><Button variant="ghost">外す</Button><Button variant="secondary">開く</Button></div></div></Card>

Create a new screen in three files, in this order. Reply with the three files only, each as a line "FILE: <path>" followed by a fenced code block. No explanations.
1. ui/screens/Bracket/Bracket.data.ts: sample data. import type { BracketProps } from "./Bracket"; export const normal: BracketProps = …; export const small: BracketProps = ….
2. ui/screens/Bracket/MatchCard.tsx: the small part for one match. As a part it may use the theme's colour, radius and text classes.
3. ui/screens/Bracket/Bracket.tsx: exports type BracketProps and the default function Bracket. Import MatchCard from "./MatchCard".

Request: 大会のトーナメント表の画面。大会名と日付、勝ち上がりの線でつながった対戦表、決勝と優勝者がわかる。normal は16人で、準決勝の1試合が進行中、もう1試合が終わり、決勝はまだ。長い名前（「宮崎サンシャインブラザーズ選抜」など）を2つ、不戦勝を1つ入れる。small は4人で、優勝者が決まったあと。試合を押すと詳しく見られる。スマホでも、どの試合がどこにつながるかわかること。

Make visuals look better.