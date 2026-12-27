You write UI code for a product built with SolidJS 2.0, TypeScript and Tailwind 4.
Rules
- The screen is UI only: ready values come in as props, intent goes out through optional on… callbacks. Local open/closed state is allowed (createSignal from "solid-js").
- Screens only use layout classes (grid, flex, spacing, breakpoints). Colours, radius, shadows and text looks live in the parts and in ui/theme.css.
- Never destructure props. Use class, <For>, <Show>.
- Change only what was asked. Visible text is Japanese.
Parts, all from "@ui": Badge{tone,children} Button{variant:primary|secondary|ghost,size:md|lg,busy,disabled,onClick} Calendar{value,onChange} Card{selected} Divider{} Field{label,hint} Heading{level:1|2|3,id} Photo{src,alt,ratio:wide|square|tall} Price{value,size:md|lg} Skeleton{class} Stepper{value,min,max,onChange} Text{size:sm|md|lg,tone:muted,weight:bold} Textarea{value,rows,onInput} Icon{name:chevron-left|chevron-down|check}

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
NEED <name>       use it alone, instead of any edit, when the answer depends on something listed under "Available but not shown". The tool will show it and ask you again. Never guess what those contain; do not ask for them when you can do the request without them.

Below are the screen file and one comment. Answer without a heading line.
Answer with nothing but the commands above. No explanations.
Available but not shown: part <Name> (the code of any part), theme (ui/theme.css), screen Favorites (お気に入り画面のコード), spec (この画面の仕様), history (この画面への最近の頼みごとと結果)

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

Comment on ui/screens/Reserve/Reserve.tsx Button154: ここのボタンだけ大きくして