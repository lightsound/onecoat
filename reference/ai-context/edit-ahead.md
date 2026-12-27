You write UI code for a product built with SolidJS 2.0, TypeScript and Tailwind 4.
Rules
- The screen is UI only: ready values come in as props, intent goes out through optional on… callbacks. Local open/closed state is allowed (createSignal from "solid-js").
- Screens only use layout classes (grid, flex, spacing, breakpoints). Colours, radius, shadows and text looks live in the parts and in ui/theme.css.
- Never destructure props. Use class, <For>, <Show>.
- Change only what was asked. Visible text is Japanese.
Parts, all from "@ui": Badge{tone,children} Button{variant:primary|secondary|ghost,size:md|lg,busy,disabled,onClick} Calendar{value,onChange} Card{selected} Divider{} Field{label,hint} Heading{level:1|2|3,id} Photo{src,alt,ratio:wide|square|tall} Price{value,size:md|lg} Skeleton{class} Stepper{value,min,max,onChange} Text{size:sm|md|lg,tone:muted,weight:bold} Textarea{value,rows,onInput} Icon{name:chevron-left|chevron-down|check}
Changing a file under ui/parts changes every screen that uses it. The counts are given. Do that only when the comment asks for it everywhere, or says so in other words; otherwise change only the pointed place, and if only a part change could do it, ADD a new prop value to the part so that other uses stay as they are.

How files are shown: each line has a name before "|", made of a word and a number, sometimes with a letter, like Card79, event344 or event347a. The names are not part of the file. All names in your reply refer to the files as shown, never to the result of another edit; copy them exactly. Where a line starts an element, the name means the whole element, from its opening to its closing tag. Every other name means that one line. Closing-tag lines and empty lines have no name. Reply with these commands only:
FILE <path>                        the file the next commands are for
SET Card79 `old` => `new`          replace a piece in that line, or in that element's opening tag; the piece must occur once there
PUT Card79                         replace it with the lines that follow, up to a line that is only END. For lines in a row: PUT case353 TO break355
ADD BEFORE Card79                  insert the lines that follow, up to END. Also ADD AFTER, and for elements ADD FIRST (first inside it), ADD LAST (last inside it)
CUT Card79                         delete it. For several in a row: CUT case353 TO break355
MOVE Card79 BEFORE Card53          move it, unchanged. Also AFTER, FIRST, LAST, and MOVE x TO y BEFORE z
WRAP div10 TO div20 IN `<div class="…">`  put a new element around these neighbours (or WRAP div10 IN … for one)
UNWRAP Card79                      remove its opening and closing tags, keep what is inside
Choose whichever writes least. Never rewrite code that stays the same.
ASK `question`   use it alone, instead of any edit, when you cannot tell what the user wants: the request could mean clearly different results, or it does not fit the place they pointed at and no single other place is obviously meant. One short question in Japanese that a word can answer. Do not ask about details you can sensibly choose yourself (how much larger, which spacing step).
NEED <name>, <name>…       use it alone, instead of any edit, when the answer depends on something listed under "Available but not shown". Name everything you need at once. The tool will show it and ask you again. Never guess what those contain; do not ask for them when you can do the request without them.

Below are the screen file, its spec, the recent requests, and then 14 separate comments. Under a comment you find the code of the parts at the pointed place.
Treat every comment on its own, as if the others did not exist. Answer each under a heading line "## <number>" with nothing but the commands above. No explanations.

Available but not shown: part <Name> (the code of any part), theme (ui/theme.css), screen Favorites (お気に入り画面のコード)

--- ui/screens/Reserve/Reserve.tsx
import1|import { Errored, For, Loading, Show } from "solid-js";
import2a|import { Badge, Button, Calendar, Card, Divider, Field, Heading, Photo, Price, Skeleton, Stepper, Text, Textarea } from "@ui";
import3b|import type { Plan, Room } from "@ui";
|
line5|/** この画面が欲しいデータの形。モックも本番も、これに合わせて渡す。 */
export6|export type ReserveProps = {
room7|  room: Room;
plans8|  plans: { light: Plan; standard: Plan; premium: Plan };
selected9|  selected: "light" | "standard" | "premium";
date10|  date?: string;
guests11|  guests: number;
note12|  note: string;
nights13|  nights: number;
roomPrice14|  roomPrice: number;
mealPrice15|  mealPrice: number;
discount16|  discount: number;
total17|  total: number;
busy18|  busy: boolean;
onSelectPlan19|  onSelectPlan?: (id: string) => void;
onDate20|  onDate?: (date: string) => void;
onGuests21|  onGuests?: (count: number) => void;
onNote22|  onNote?: (text: string) => void;
onReserve23|  onReserve?: () => void;
onRetry24|  onRetry?: () => void;
line25|};
|
export27|export default function Reserve(p: ReserveProps) {
return28|  return (
main29|    <main class="mx-auto grid max-w-6xl gap-8 p-6 pb-28 lg:grid-cols-[1fr_360px] lg:pb-6">
div30|      <div class="grid content-start gap-8">
header31|        <header class="grid gap-3">
Heading32|          <Heading level={1}>{p.room.name}</Heading>
div33a|          <div class="flex flex-wrap items-center gap-2">
Badge34|            <Badge tone="accent">{p.room.area}</Badge>
Text35|            <Text size="sm" tone="muted">最大{p.room.capacity}名</Text>
|          </div>
Photo37|          <Photo src={p.room.photo} alt={`${p.room.name}の写真`} ratio="wide" />
|        </header>
|
section40|        <section class="grid gap-4" aria-labelledby="plan-heading">
Heading41|          <Heading level={2} id="plan-heading">プランを選ぶ</Heading>
Errored42|          <Errored
fallback43|            fallback={
Card44|              <Card>
div45|                <div class="grid justify-items-start gap-3 p-4">
Text46|                  <Text>プランを読み込めませんでした</Text>
Button47|                  <Button variant="secondary" onClick={() => p.onRetry?.()}>もう一度</Button>
|                </div>
|              </Card>
line50|            }
line51a|          >
Loading52|            <Loading fallback={<Skeleton class="h-40" />}>
Card53|              <Card selected={p.selected === "light"}>
div54|                <div class="grid gap-3 p-4">
div55a|                  <div class="flex items-start justify-between gap-4">
Heading56|                    <Heading level={3}>{p.plans.light.name}</Heading>
Price57|                    <Price value={p.plans.light.price} />
|                  </div>
Text59|                  <Text tone="muted">{p.plans.light.summary}</Text>
div60|                  <div class="flex justify-end gap-2">
Button61|                    <Button variant="ghost">詳しく見る</Button>
Button62a|                    <Button variant="secondary" onClick={() => p.onSelectPlan?.("light")}>選ぶ</Button>
|                  </div>
|                </div>
|              </Card>
Card66|              <Card selected={p.selected === "standard"}>
div67|                <div class="grid gap-3 p-4">
div68a|                  <div class="flex items-start justify-between gap-4">
Heading69|                    <Heading level={3}>{p.plans.standard.name}</Heading>
Price70|                    <Price value={p.plans.standard.price} />
|                  </div>
Text72|                  <Text tone="muted">{p.plans.standard.summary}</Text>
div73|                  <div class="flex justify-end gap-2">
Button74|                    <Button variant="ghost">詳しく見る</Button>
Button75a|                    <Button variant="secondary" onClick={() => p.onSelectPlan?.("standard")}>選ぶ</Button>
|                  </div>
|                </div>
|              </Card>
Card79|              <Card selected={p.selected === "premium"}>
div80|                <div class="grid gap-3 p-4">
div81a|                  <div class="flex items-start justify-between gap-4">
Heading82|                    <Heading level={3}>{p.plans.premium.name}</Heading>
Price83|                    <Price value={p.plans.premium.price} />
|                  </div>
Text85|                  <Text tone="muted">{p.plans.premium.summary}</Text>
div86|                  <div class="flex justify-end gap-2">
Button87|                    <Button variant="ghost">詳しく見る</Button>
Button88a|                    <Button variant="secondary" onClick={() => p.onSelectPlan?.("premium")}>選ぶ</Button>
|                  </div>
|                </div>
|              </Card>
|            </Loading>
|          </Errored>
|        </section>
|
section96|        <section class="grid gap-4" aria-labelledby="date-heading">
Heading97|          <Heading level={2} id="date-heading">日付</Heading>
Card98|          <Card>
div99|            <div class="grid gap-3 p-4">
Calendar100|              <Calendar value={p.date} onChange={(date) => p.onDate?.(date)} />
Text101|              <Text size="sm" tone="muted">空きのない日は選べません</Text>
|            </div>
|          </Card>
|        </section>
|
section106|        <section class="grid gap-4" aria-labelledby="guests-heading">
Heading107|          <Heading level={2} id="guests-heading">人数</Heading>
Card108|          <Card>
div109|            <div class="flex items-center justify-between gap-4 p-4">
Text110|              <Text>大人</Text>
Stepper111|              <Stepper value={p.guests} min={1} max={p.room.capacity} onChange={(count) => p.onGuests?.(count)} />
|            </div>
|          </Card>
|        </section>
|
section116|        <section class="grid gap-4" aria-labelledby="note-heading">
Heading117|          <Heading level={2} id="note-heading">ご要望</Heading>
Card118|          <Card>
div119|            <div class="grid gap-3 p-4">
Field120|              <Field label="宿に伝えたいこと" hint="アレルギーや到着時刻など">
Textarea121|                <Textarea value={p.note} rows={4} onInput={(text) => p.onNote?.(text)} />
|              </Field>
Text123|              <Text size="sm" tone="muted">ご希望に沿えない場合があります</Text>
|            </div>
|          </Card>
|        </section>
|      </div>
|
aside129|      <aside class="hidden content-start gap-4 lg:grid">
Card130|        <Card>
div131|          <div class="grid gap-4 p-4">
Heading132|            <Heading level={2}>予約の内容</Heading>
div133a|            <div class="grid gap-2">
div134b|              <div class="flex justify-between gap-4">
Text135|                <Text tone="muted">部屋代（{p.nights}泊）</Text>
Price136|                <Price value={p.roomPrice} />
|              </div>
div138|              <div class="flex justify-between gap-4">
Text139|                <Text tone="muted">食事</Text>
Price140|                <Price value={p.mealPrice} />
|              </div>
Show142|              <Show when={p.discount > 0}>
div143|                <div class="flex justify-between gap-4">
Text144|                  <Text tone="muted">割引</Text>
Price145|                  <Price value={-p.discount} />
|                </div>
|              </Show>
|            </div>
Divider149|            <Divider />
div150|            <div class="flex justify-between gap-4">
Text151|              <Text weight="bold">合計</Text>
Price152|              <Price value={p.total} size="lg" />
|            </div>
Button154|            <Button variant="primary" busy={p.busy} disabled={!p.date} onClick={() => p.onReserve?.()}>予約する</Button>
|          </div>
|        </Card>
|      </aside>
|
div159|      <div class="fixed inset-x-0 bottom-0 lg:hidden">
Card160|        <Card>
div161a|          <div class="grid gap-4 p-4">
div162b|            <div class="flex justify-between gap-4">
Text163|              <Text weight="bold">合計</Text>
Price164|              <Price value={p.total} size="lg" />
|            </div>
Button166|            <Button variant="primary" busy={p.busy} disabled={!p.date} onClick={() => p.onReserve?.()}>予約する</Button>
|          </div>
|        </Card>
|      </div>
|    </main>
line171|  );
line172a|}

予約画面の仕様
- 予約の取り消しは、泊まる日の前日の18時まで無料。それを過ぎると宿泊料の半額、当日は全額がかかる。
- 日付を選ぶまで、予約ボタンは押せない。
- 人数は部屋の定員まで。子どもも1名と数える。
- 食物アレルギーへの対応は、3日前までに申し出てもらう。
- 金額はすべて税とサービス料を含む。

この画面への最近の頼みごと（新しい順）
- 21:40 aside の合計の金額: 「もっと大きく」 → Price の size を md から lg に変えた（今もそのまま）
- 21:32 「プランを選ぶ」の見出し: 「上の余白を広く」 → 取り消した

=== 1
--- ui/parts/Button.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type ButtonProps = {
variant4|  variant?: "primary" | "secondary" | "ghost";
size5|  size?: "md" | "lg";
busy6|  busy?: boolean;
disabled7|  disabled?: boolean;
onClick8|  onClick?: () => void;
children9|  children: JSX.Element;
line10|};
|
export12|export function Button(p: ButtonProps) {
return13|  return (
button14|    <button
type15|      type="button"
data-variant16|      data-variant={p.variant ?? "secondary"}
data-size17|      data-size={p.size ?? "md"}
data-busy18|      data-busy={p.busy ? "" : undefined}
disabled19|      disabled={p.disabled || p.busy}
onClick20|      onClick={() => p.onClick?.()}
class21|      class="inline-flex cursor-pointer items-center justify-center gap-2 rounded-control font-medium transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 data-[size=lg]:h-12 data-[size=lg]:px-6 data-[size=lg]:text-body data-[size=md]:h-10 data-[size=md]:px-4 data-[size=md]:text-meta data-[variant=ghost]:text-ink-muted data-[variant=ghost]:hover:bg-raised data-[variant=primary]:bg-accent data-[variant=primary]:text-on-accent data-[variant=primary]:hover:bg-accent-strong data-[variant=secondary]:border data-[variant=secondary]:border-line data-[variant=secondary]:bg-surface data-[variant=secondary]:text-ink"
line22|    >
p23|      {p.children}
|    </button>
line25a|  );
line26|}
(Button: used 11 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx Button154: ここのボタンだけ大きくして

=== 2
--- ui/parts/Card.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type CardProps = { selected?: boolean; children: JSX.Element };
|
export5a|export function Card(p: CardProps) {
return6|  return (
div7|    <div
data-selected8|      data-selected={p.selected ? "" : undefined}
class9|      class="rounded-card border border-line bg-surface text-ink data-selected:border-accent data-selected:outline data-selected:outline-accent"
line10|    >
p11|      {p.children}
|    </div>
line13a|  );
line14|}
(Card: used 10 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx Card79: このプランを一番上に出して。見た目は変えない

=== 3
--- ui/parts/Card.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type CardProps = { selected?: boolean; children: JSX.Element };
|
export5a|export function Card(p: CardProps) {
return6|  return (
div7|    <div
data-selected8|      data-selected={p.selected ? "" : undefined}
class9|      class="rounded-card border border-line bg-surface text-ink data-selected:border-accent data-selected:outline data-selected:outline-accent"
line10|    >
p11|      {p.children}
|    </div>
line13a|  );
line14|}
(Card: used 10 times in 2 screens)
--- ui/parts/Field.tsx
import1|import { Show } from "solid-js";
import2a|import type { JSX } from "@solidjs/web";
|
export4|export type FieldProps = { label: string; hint?: string; children: JSX.Element };
|
export6a|export function Field(p: FieldProps) {
return7|  return (
label8|    <label class="grid gap-1.5">
span9|      <span class="text-meta font-medium text-ink">{p.label}</span>
p10|      {p.children}
Show11|      <Show when={p.hint}><span class="text-meta text-ink-muted">{p.hint}</span></Show>
|    </label>
line13|  );
line14a|}
(Field: used 1 times in 1 screens)
--- ui/parts/Heading.tsx
import1|import type { JSX } from "@solidjs/web";
import2a|import { Dynamic } from "@solidjs/web";
|
export4|export type HeadingProps = { level: 1 | 2 | 3; id?: string; children: JSX.Element };
|
export6a|export function Heading(p: HeadingProps) {
return7|  return (
Dynamic8|    <Dynamic
component9|      component={`h${p.level}`}
id10|      id={p.id}
data-level11|      data-level={p.level}
class12|      class="font-bold text-ink data-[level=1]:text-title data-[level=2]:text-section data-[level=3]:text-body"
line13|    >
p14|      {p.children}
|    </Dynamic>
line16a|  );
line17|}
(Heading: used 11 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx section116: この欄はいらない

=== 4
--- ui/parts/Price.tsx
export1|export type PriceProps = { value: number; size?: "md" | "lg" };
|
export3a|export function Price(p: PriceProps) {
return4|  return (
span5|    <span data-size={p.size ?? "md"} class="whitespace-nowrap font-bold text-ink tabular-nums data-[size=lg]:text-section data-[size=md]:text-body">
p6|      {p.value.toLocaleString("ja-JP")}円
|    </span>
line8|  );
line9a|}
(Price: used 9 times in 2 screens)
--- ui/parts/Text.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type TextProps = { size?: "sm" | "md" | "lg"; tone?: "muted"; weight?: "bold"; children: JSX.Element };
|
export5a|export function Text(p: TextProps) {
return6|  return (
p7|    <p
data-size8|      data-size={p.size ?? "md"}
data-tone9|      data-tone={p.tone}
data-weight10|      data-weight={p.weight}
class11|      class="text-ink data-[size=lg]:text-section data-[size=md]:text-body data-[size=sm]:text-meta data-[tone=muted]:text-ink-muted data-[weight=bold]:font-bold"
line12|    >
p13|      {p.children}
|    </p>
line15a|  );
line16|}
(Text: used 16 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx div150: 合計の下に小さく「税・サービス料込み」と入れて。スマホの方の合計にも

=== 5
--- ui/parts/Card.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type CardProps = { selected?: boolean; children: JSX.Element };
|
export5a|export function Card(p: CardProps) {
return6|  return (
div7|    <div
data-selected8|      data-selected={p.selected ? "" : undefined}
class9|      class="rounded-card border border-line bg-surface text-ink data-selected:border-accent data-selected:outline data-selected:outline-accent"
line10|    >
p11|      {p.children}
|    </div>
line13a|  );
line14|}
(Card: used 10 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx Card130: カードに薄い影を付けて。どの画面のカードも同じように

=== 6
--- ui/parts/Badge.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type BadgeProps = { tone?: "accent" | "quiet" | "line"; children: JSX.Element };
|
export5a|export function Badge(p: BadgeProps) {
return6|  return (
span7|    <span
data-tone8|      data-tone={p.tone ?? "quiet"}
class9|      class="inline-flex items-center rounded-control px-2 py-0.5 text-meta font-medium data-[tone=accent]:bg-accent data-[tone=accent]:text-on-accent data-[tone=quiet]:bg-raised data-[tone=quiet]:text-ink-muted data-[tone=line]:border data-[tone=line]:border-line data-[tone=line]:text-ink"
line10|    >
p11|      {p.children}
|    </span>
line13a|  );
line14|}
(Badge: used 2 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx Badge34: このバッジ、緑の塗りをやめて、枠線だけの見た目にして

=== 7
--- ui/parts/Price.tsx
export1|export type PriceProps = { value: number; size?: "md" | "lg" };
|
export3a|export function Price(p: PriceProps) {
return4|  return (
span5|    <span data-size={p.size ?? "md"} class="whitespace-nowrap font-bold text-ink tabular-nums data-[size=lg]:text-section data-[size=md]:text-body">
p6|      {p.value.toLocaleString("ja-JP")}円
|    </span>
line8|  );
line9a|}
(Price: used 9 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx Price152: やっぱり、さっき直す前の大きさに戻して

=== 8
--- ui/parts/Badge.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type BadgeProps = { tone?: "accent" | "quiet" | "line"; children: JSX.Element };
|
export5a|export function Badge(p: BadgeProps) {
return6|  return (
span7|    <span
data-tone8|      data-tone={p.tone ?? "quiet"}
class9|      class="inline-flex items-center rounded-control px-2 py-0.5 text-meta font-medium data-[tone=accent]:bg-accent data-[tone=accent]:text-on-accent data-[tone=quiet]:bg-raised data-[tone=quiet]:text-ink-muted data-[tone=line]:border data-[tone=line]:border-line data-[tone=line]:text-ink"
line10|    >
p11|      {p.children}
|    </span>
line13a|  );
line14|}
(Badge: used 2 times in 2 screens)
--- ui/parts/Heading.tsx
import1|import type { JSX } from "@solidjs/web";
import2a|import { Dynamic } from "@solidjs/web";
|
export4|export type HeadingProps = { level: 1 | 2 | 3; id?: string; children: JSX.Element };
|
export6a|export function Heading(p: HeadingProps) {
return7|  return (
Dynamic8|    <Dynamic
component9|      component={`h${p.level}`}
id10|      id={p.id}
data-level11|      data-level={p.level}
class12|      class="font-bold text-ink data-[level=1]:text-title data-[level=2]:text-section data-[level=3]:text-body"
line13|    >
p14|      {p.children}
|    </Dynamic>
line16a|  );
line17|}
(Heading: used 11 times in 2 screens)
--- ui/parts/Photo.tsx
export1|export type PhotoProps = { src: string; alt: string; ratio?: "wide" | "square" | "tall" };
|
export3a|export function Photo(p: PhotoProps) {
return4|  return (
img5|    <img
src6|      src={p.src}
alt7|      alt={p.alt}
data-ratio8|      data-ratio={p.ratio ?? "wide"}
class9|      class="block w-full rounded-card bg-raised object-cover data-[ratio=square]:aspect-square data-[ratio=tall]:aspect-[3/4] data-[ratio=wide]:aspect-[16/9]"
line10|    />
line11a|  );
line12b|}
(Photo: used 2 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx header31: 宿の名前と「最大4名」の並べ方を、お気に入り画面の見出しと件数の並べ方にそろえて。地域のバッジは名前の下に残す

=== 9
--- ui/parts/Text.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type TextProps = { size?: "sm" | "md" | "lg"; tone?: "muted"; weight?: "bold"; children: JSX.Element };
|
export5a|export function Text(p: TextProps) {
return6|  return (
p7|    <p
data-size8|      data-size={p.size ?? "md"}
data-tone9|      data-tone={p.tone}
data-weight10|      data-weight={p.weight}
class11|      class="text-ink data-[size=lg]:text-section data-[size=md]:text-body data-[size=sm]:text-meta data-[tone=muted]:text-ink-muted data-[weight=bold]:font-bold"
line12|    >
p13|      {p.children}
|    </p>
line15a|  );
line16|}
(Text: used 16 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx Text101: ここの下に、取り消しの決まりを仕様のとおりに1〜2文で書いて

=== 10
--- ui/parts/Calendar.tsx
import1|import { For } from "solid-js";
|
export3|export type CalendarProps = { value?: string; onChange?: (date: string) => void };
|
const5|const days = Array.from({ length: 35 }, (_, i) => i - 1);
|
export7|export function Calendar(p: CalendarProps) {
return8|  return (
div9|    <div class="grid gap-2">
p10|      <p class="text-body font-bold">2027年3月</p>
div11a|      <div class="grid grid-cols-7 gap-1 text-center">
For12|        <For each={["日", "月", "火", "水", "木", "金", "土"]}>{(d) => <span class="text-meta text-ink-muted">{d}</span>}</For>
For13a|        <For each={days}>
d14|          {(d) => {
const15|            const iso = `2027-03-${String(d + 1).padStart(2, "0")}`;
return16|            return d < 0 || d > 30 ? <span /> : (
button17|              <button type="button" disabled={d % 9 === 4} data-on={p.value === iso ? "" : undefined} class="h-10 cursor-pointer rounded-control text-body tabular-nums hover:bg-raised disabled:cursor-not-allowed disabled:text-ink-muted disabled:line-through disabled:opacity-50 data-on:bg-accent data-on:text-on-accent" onClick={() => p.onChange?.(iso)}>
d18|                {d + 1}
|              </button>
line20|            );
line21a|          }}
|        </For>
|      </div>
|    </div>
line25|  );
line26a|}
(Calendar: used 1 times in 1 screens)
--- ui/parts/Card.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type CardProps = { selected?: boolean; children: JSX.Element };
|
export5a|export function Card(p: CardProps) {
return6|  return (
div7|    <div
data-selected8|      data-selected={p.selected ? "" : undefined}
class9|      class="rounded-card border border-line bg-surface text-ink data-selected:border-accent data-selected:outline data-selected:outline-accent"
line10|    >
p11|      {p.children}
|    </div>
line13a|  );
line14|}
(Card: used 10 times in 2 screens)
--- ui/parts/Heading.tsx
import1|import type { JSX } from "@solidjs/web";
import2a|import { Dynamic } from "@solidjs/web";
|
export4|export type HeadingProps = { level: 1 | 2 | 3; id?: string; children: JSX.Element };
|
export6a|export function Heading(p: HeadingProps) {
return7|  return (
Dynamic8|    <Dynamic
component9|      component={`h${p.level}`}
id10|      id={p.id}
data-level11|      data-level={p.level}
class12|      class="font-bold text-ink data-[level=1]:text-title data-[level=2]:text-section data-[level=3]:text-body"
line13|    >
p14|      {p.children}
|    </Dynamic>
line16a|  );
line17|}
(Heading: used 11 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx section96: 日付と人数を横に並べて。スマホでは縦のまま

=== 11
--- ui/parts/Price.tsx
export1|export type PriceProps = { value: number; size?: "md" | "lg" };
|
export3a|export function Price(p: PriceProps) {
return4|  return (
span5|    <span data-size={p.size ?? "md"} class="whitespace-nowrap font-bold text-ink tabular-nums data-[size=lg]:text-section data-[size=md]:text-body">
p6|      {p.value.toLocaleString("ja-JP")}円
|    </span>
line8|  );
line9a|}
(Price: used 9 times in 2 screens)
--- ui/parts/Text.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type TextProps = { size?: "sm" | "md" | "lg"; tone?: "muted"; weight?: "bold"; children: JSX.Element };
|
export5a|export function Text(p: TextProps) {
return6|  return (
p7|    <p
data-size8|      data-size={p.size ?? "md"}
data-tone9|      data-tone={p.tone}
data-weight10|      data-weight={p.weight}
class11|      class="text-ink data-[size=lg]:text-section data-[size=md]:text-body data-[size=sm]:text-meta data-[tone=muted]:text-ink-muted data-[weight=bold]:font-bold"
line12|    >
p13|      {p.children}
|    </p>
line15a|  );
line16|}
(Text: used 16 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx div133a: 内訳は最初は閉じておいて、押したら開くようにして

=== 12
--- ui/parts/Button.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type ButtonProps = {
variant4|  variant?: "primary" | "secondary" | "ghost";
size5|  size?: "md" | "lg";
busy6|  busy?: boolean;
disabled7|  disabled?: boolean;
onClick8|  onClick?: () => void;
children9|  children: JSX.Element;
line10|};
|
export12|export function Button(p: ButtonProps) {
return13|  return (
button14|    <button
type15|      type="button"
data-variant16|      data-variant={p.variant ?? "secondary"}
data-size17|      data-size={p.size ?? "md"}
data-busy18|      data-busy={p.busy ? "" : undefined}
disabled19|      disabled={p.disabled || p.busy}
onClick20|      onClick={() => p.onClick?.()}
class21|      class="inline-flex cursor-pointer items-center justify-center gap-2 rounded-control font-medium transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 data-[size=lg]:h-12 data-[size=lg]:px-6 data-[size=lg]:text-body data-[size=md]:h-10 data-[size=md]:px-4 data-[size=md]:text-meta data-[variant=ghost]:text-ink-muted data-[variant=ghost]:hover:bg-raised data-[variant=primary]:bg-accent data-[variant=primary]:text-on-accent data-[variant=primary]:hover:bg-accent-strong data-[variant=secondary]:border data-[variant=secondary]:border-line data-[variant=secondary]:bg-surface data-[variant=secondary]:text-ink"
line22|    >
p23|      {p.children}
|    </button>
line25a|  );
line26|}
(Button: used 11 times in 2 screens)
--- ui/parts/Card.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type CardProps = { selected?: boolean; children: JSX.Element };
|
export5a|export function Card(p: CardProps) {
return6|  return (
div7|    <div
data-selected8|      data-selected={p.selected ? "" : undefined}
class9|      class="rounded-card border border-line bg-surface text-ink data-selected:border-accent data-selected:outline data-selected:outline-accent"
line10|    >
p11|      {p.children}
|    </div>
line13a|  );
line14|}
(Card: used 10 times in 2 screens)
--- ui/parts/Heading.tsx
import1|import type { JSX } from "@solidjs/web";
import2a|import { Dynamic } from "@solidjs/web";
|
export4|export type HeadingProps = { level: 1 | 2 | 3; id?: string; children: JSX.Element };
|
export6a|export function Heading(p: HeadingProps) {
return7|  return (
Dynamic8|    <Dynamic
component9|      component={`h${p.level}`}
id10|      id={p.id}
data-level11|      data-level={p.level}
class12|      class="font-bold text-ink data-[level=1]:text-title data-[level=2]:text-section data-[level=3]:text-body"
line13|    >
p14|      {p.children}
|    </Dynamic>
line16a|  );
line17|}
(Heading: used 11 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx Loading52: 読込中は、3枚のカードが並んでいる形の灰色の板にして

=== 13
--- ui/parts/Button.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type ButtonProps = {
variant4|  variant?: "primary" | "secondary" | "ghost";
size5|  size?: "md" | "lg";
busy6|  busy?: boolean;
disabled7|  disabled?: boolean;
onClick8|  onClick?: () => void;
children9|  children: JSX.Element;
line10|};
|
export12|export function Button(p: ButtonProps) {
return13|  return (
button14|    <button
type15|      type="button"
data-variant16|      data-variant={p.variant ?? "secondary"}
data-size17|      data-size={p.size ?? "md"}
data-busy18|      data-busy={p.busy ? "" : undefined}
disabled19|      disabled={p.disabled || p.busy}
onClick20|      onClick={() => p.onClick?.()}
class21|      class="inline-flex cursor-pointer items-center justify-center gap-2 rounded-control font-medium transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 data-[size=lg]:h-12 data-[size=lg]:px-6 data-[size=lg]:text-body data-[size=md]:h-10 data-[size=md]:px-4 data-[size=md]:text-meta data-[variant=ghost]:text-ink-muted data-[variant=ghost]:hover:bg-raised data-[variant=primary]:bg-accent data-[variant=primary]:text-on-accent data-[variant=primary]:hover:bg-accent-strong data-[variant=secondary]:border data-[variant=secondary]:border-line data-[variant=secondary]:bg-surface data-[variant=secondary]:text-ink"
line22|    >
p23|      {p.children}
|    </button>
line25a|  );
line26|}
(Button: used 11 times in 2 screens)
Comment on ui/screens/Reserve/Reserve.tsx Button61: 丸くして

=== 14
--- ui/parts/Card.tsx
import1|import type { JSX } from "@solidjs/web";
|
export3|export type CardProps = { selected?: boolean; children: JSX.Element };
|
export5a|export function Card(p: CardProps) {
return6|  return (
div7|    <div
data-selected8|      data-selected={p.selected ? "" : undefined}
class9|      class="rounded-card border border-line bg-surface text-ink data-selected:border-accent data-selected:outline data-selected:outline-accent"
line10|    >
p11|      {p.children}
|    </div>
line13a|  );
line14|}
(Card: used 10 times in 2 screens)
--- ui/parts/Heading.tsx
import1|import type { JSX } from "@solidjs/web";
import2a|import { Dynamic } from "@solidjs/web";
|
export4|export type HeadingProps = { level: 1 | 2 | 3; id?: string; children: JSX.Element };
|
export6a|export function Heading(p: HeadingProps) {
return7|  return (
Dynamic8|    <Dynamic
component9|      component={`h${p.level}`}
id10|      id={p.id}
data-level11|      data-level={p.level}
class12|      class="font-bold text-ink data-[level=1]:text-title data-[level=2]:text-section data-[level=3]:text-body"
line13|    >
p14|      {p.children}
|    </Dynamic>
line16a|  );
line17|}
(Heading: used 11 times in 2 screens)
--- ui/parts/Stepper.tsx
export1|export type StepperProps = { value: number; min?: number; max?: number; onChange?: (value: number) => void };
|
const3|const button = "grid size-10 cursor-pointer place-items-center rounded-control border border-line bg-surface text-body text-ink disabled:cursor-not-allowed disabled:opacity-40";
|
export5|export function Stepper(p: StepperProps) {
return6|  return (
div7|    <div class="flex items-center gap-3">
button8|      <button type="button" class={button} aria-label="減らす" disabled={p.value <= (p.min ?? 0)} onClick={() => p.onChange?.(p.value - 1)}>−</button>
output9|      <output class="min-w-6 text-center text-body font-bold tabular-nums">{p.value}</output>
button10a|      <button type="button" class={button} aria-label="増やす" disabled={p.value >= (p.max ?? 99)} onClick={() => p.onChange?.(p.value + 1)}>＋</button>
|    </div>
line12|  );
line13a|}
(Stepper: used 1 times in 1 screens)
Comment on ui/screens/Reserve/Reserve.tsx section106: ここ、なんか違う