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

Existing screens of this product, for its habits. Do not copy their layout when the content asks for another.
--- ui/screens/Reserve/Reserve.tsx
import { Errored, For, Loading, Show } from "solid-js";
import { Badge, Button, Calendar, Card, Divider, Field, Heading, Photo, Price, Skeleton, Stepper, Text, Textarea } from "@ui";
import type { Plan, Room } from "@ui";

/** この画面が欲しいデータの形。モックも本番も、これに合わせて渡す。 */
export type ReserveProps = {
  room: Room;
  plans: { light: Plan; standard: Plan; premium: Plan };
  selected: "light" | "standard" | "premium";
  date?: string;
  guests: number;
  note: string;
  nights: number;
  roomPrice: number;
  mealPrice: number;
  discount: number;
  total: number;
  busy: boolean;
  onSelectPlan?: (id: string) => void;
  onDate?: (date: string) => void;
  onGuests?: (count: number) => void;
  onNote?: (text: string) => void;
  onReserve?: () => void;
  onRetry?: () => void;
};

export default function Reserve(p: ReserveProps) {
  return (
    <main class="mx-auto grid max-w-6xl gap-8 p-6 pb-28 lg:grid-cols-[1fr_360px] lg:pb-6">
      <div class="grid content-start gap-8">
        <header class="grid gap-3">
          <Heading level={1}>{p.room.name}</Heading>
          <div class="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{p.room.area}</Badge>
            <Text size="sm" tone="muted">最大{p.room.capacity}名</Text>
          </div>
          <Photo src={p.room.photo} alt={`${p.room.name}の写真`} ratio="wide" />
        </header>

        <section class="grid gap-4" aria-labelledby="plan-heading">
          <Heading level={2} id="plan-heading">プランを選ぶ</Heading>
          <Errored
            fallback={
              <Card>
                <div class="grid justify-items-start gap-3 p-4">
                  <Text>プランを読み込めませんでした</Text>
                  <Button variant="secondary" onClick={() => p.onRetry?.()}>もう一度</Button>
                </div>
              </Card>
            }
          >
            <Loading fallback={<Skeleton class="h-40" />}>
              <Card selected={p.selected === "light"}>
                <div class="grid gap-3 p-4">
                  <div class="flex items-start justify-between gap-4">
                    <Heading level={3}>{p.plans.light.name}</Heading>
                    <Price value={p.plans.light.price} />
                  </div>
                  <Text tone="muted">{p.plans.light.summary}</Text>
                  <div class="flex justify-end gap-2">
                    <Button variant="ghost">詳しく見る</Button>
                    <Button variant="secondary" onClick={() => p.onSelectPlan?.("light")}>選ぶ</Button>
                  </div>
                </div>
              </Card>
              <Card selected={p.selected === "standard"}>
                <div class="grid gap-3 p-4">
                  <div class="flex items-start justify-between gap-4">
                    <Heading level={3}>{p.plans.standard.name}</Heading>
                    <Price value={p.plans.standard.price} />
                  </div>
                  <Text tone="muted">{p.plans.standard.summary}</Text>
                  <div class="flex justify-end gap-2">
                    <Button variant="ghost">詳しく見る</Button>
                    <Button variant="secondary" onClick={() => p.onSelectPlan?.("standard")}>選ぶ</Button>
                  </div>
                </div>
              </Card>
              <Card selected={p.selected === "premium"}>
                <div class="grid gap-3 p-4">
                  <div class="flex items-start justify-between gap-4">
                    <Heading level={3}>{p.plans.premium.name}</Heading>
                    <Price value={p.plans.premium.price} />
                  </div>
                  <Text tone="muted">{p.plans.premium.summary}</Text>
                  <div class="flex justify-end gap-2">
                    <Button variant="ghost">詳しく見る</Button>
                    <Button variant="secondary" onClick={() => p.onSelectPlan?.("premium")}>選ぶ</Button>
                  </div>
                </div>
              </Card>
            </Loading>
          </Errored>
        </section>

        <section class="grid gap-4" aria-labelledby="date-heading">
          <Heading level={2} id="date-heading">日付</Heading>
          <Card>
            <div class="grid gap-3 p-4">
              <Calendar value={p.date} onChange={(date) => p.onDate?.(date)} />
              <Text size="sm" tone="muted">空きのない日は選べません</Text>
            </div>
          </Card>
        </section>

        <section class="grid gap-4" aria-labelledby="guests-heading">
          <Heading level={2} id="guests-heading">人数</Heading>
          <Card>
            <div class="flex items-center justify-between gap-4 p-4">
              <Text>大人</Text>
              <Stepper value={p.guests} min={1} max={p.room.capacity} onChange={(count) => p.onGuests?.(count)} />
            </div>
          </Card>
        </section>

        <section class="grid gap-4" aria-labelledby="note-heading">
          <Heading level={2} id="note-heading">ご要望</Heading>
          <Card>
            <div class="grid gap-3 p-4">
              <Field label="宿に伝えたいこと" hint="アレルギーや到着時刻など">
                <Textarea value={p.note} rows={4} onInput={(text) => p.onNote?.(text)} />
              </Field>
              <Text size="sm" tone="muted">ご希望に沿えない場合があります</Text>
            </div>
          </Card>
        </section>
      </div>

      <aside class="hidden content-start gap-4 lg:grid">
        <Card>
          <div class="grid gap-4 p-4">
            <Heading level={2}>予約の内容</Heading>
            <div class="grid gap-2">
              <div class="flex justify-between gap-4">
                <Text tone="muted">部屋代（{p.nights}泊）</Text>
                <Price value={p.roomPrice} />
              </div>
              <div class="flex justify-between gap-4">
                <Text tone="muted">食事</Text>
                <Price value={p.mealPrice} />
              </div>
              <Show when={p.discount > 0}>
                <div class="flex justify-between gap-4">
                  <Text tone="muted">割引</Text>
                  <Price value={-p.discount} />
                </div>
              </Show>
            </div>
            <Divider />
            <div class="flex justify-between gap-4">
              <Text weight="bold">合計</Text>
              <Price value={p.total} size="lg" />
            </div>
            <Button variant="primary" busy={p.busy} disabled={!p.date} onClick={() => p.onReserve?.()}>予約する</Button>
          </div>
        </Card>
      </aside>

      <div class="fixed inset-x-0 bottom-0 lg:hidden">
        <Card>
          <div class="grid gap-4 p-4">
            <div class="flex justify-between gap-4">
              <Text weight="bold">合計</Text>
              <Price value={p.total} size="lg" />
            </div>
            <Button variant="primary" busy={p.busy} disabled={!p.date} onClick={() => p.onReserve?.()}>予約する</Button>
          </div>
        </Card>
      </div>
    </main>
  );
}

--- ui/screens/Favorites/Favorites.tsx
import { For, Show } from "solid-js";
import { Badge, Button, Card, Heading, Photo, Price, Text } from "@ui";
import type { Room } from "@ui";

export type FavoritesProps = {
  rooms: (Room & { id: string; price: number })[];
  onOpen?: (id: string) => void;
  onRemove?: (id: string) => void;
};

export default function Favorites(p: FavoritesProps) {
  return (
    <main class="mx-auto grid max-w-6xl gap-6 p-6">
      <header class="flex items-baseline justify-between gap-4">
        <Heading level={1}>お気に入り</Heading>
        <Text size="sm" tone="muted">{p.rooms.length}件</Text>
      </header>
      <Show when={p.rooms.length} fallback={<Text tone="muted">お気に入りはまだありません</Text>}>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <For each={p.rooms}>
            {(room) => (
              <Card>
                <div class="grid gap-3 p-4">
                  <Photo src={room.photo} alt={`${room.name}の写真`} />
                  <Heading level={3}>{room.name}</Heading>
                  <div class="flex items-center justify-between gap-4">
                    <Badge tone="line">{room.area}</Badge>
                    <Price value={room.price} />
                  </div>
                  <div class="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => p.onRemove?.(room.id)}>外す</Button>
                    <Button variant="secondary" onClick={() => p.onOpen?.(room.id)}>空きを見る</Button>
                  </div>
                </div>
              </Card>
            )}
          </For>
        </div>
      </Show>
    </main>
  );
}

You write UI code for a product built with SolidJS 2.0, TypeScript and Tailwind 4.
Rules
- The screen is UI only: ready values come in as props, intent goes out through optional on… callbacks. Local open/closed state is allowed (createSignal from "solid-js").
- Screens only use layout classes (grid, flex, spacing, breakpoints). Colours, radius, shadows and text looks live in the parts and in ui/theme.css.
- Never destructure props. Use class, <For>, <Show>.
- Visible text is Japanese. The screen must work from 375px phones to 1200px desktops.
Parts, all from "@ui": Badge{tone,children} Button{variant:primary|secondary|ghost,size:md|lg,busy,disabled,onClick} Calendar{value,onChange} Card{selected} Divider{} Field{label,hint} Heading{level:1|2|3,id} Photo{src,alt,ratio:wide|square|tall} Price{value,size:md|lg} Skeleton{class} Stepper{value,min,max,onChange} Text{size:sm|md|lg,tone:muted,weight:bold} Textarea{value,rows,onInput} Icon{name:chevron-left|chevron-down|check}
- Icon only has the three names listed. Do not import anything else.

Create a new screen in two files, in this order. Reply with the two files only, each as a line "FILE: <path>" followed by a fenced code block. No explanations.
1. ui/screens/Bookings/Bookings.data.ts: sample data. import type { BookingsProps } from "./Bookings"; export const normal: BookingsProps = …; export const empty: BookingsProps = …. For photos use "/p/1.svg" to "/p/6.svg". Today is 2027-03-01.
2. ui/screens/Bookings/Bookings.tsx: exports type BookingsProps and the default function Bookings.

Request: 自分の予約の一覧画面。次の泊まりがひと目でわかるように。これからの予約（3件）と、過去の宿泊（4件）を見られる。これからの予約は内容を見る・取り消すができ、過去の宿泊はもう一度予約できる。予約が1件もないときの見せ方も。