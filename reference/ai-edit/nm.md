You write UI code for a product built with SolidJS 2.0, TypeScript and Tailwind 4.
Rules
- The screen is UI only: ready values come in as props, intent goes out through optional on… callbacks. Local open/closed state is allowed (createSignal from "solid-js").
- Screens only use layout classes (grid, flex, spacing, breakpoints). Colours, radius and text looks live in the parts and in ui/theme.css.
- Never destructure props. Use class, <For>, <Show>.
- Change only what was asked. Visible text is Japanese.
Parts, all from "@ui": Badge{tone} Button{variant:primary|secondary|ghost,size:md|lg,busy,disabled,onClick} Calendar{value,onChange} Card{selected} Divider{} Field{label,hint} Heading{level:1|2|3,id} Photo{src,alt,ratio} Price{value,size:md|lg} Skeleton{class} Stepper{value,min,max,onChange} Text{size:sm|md|lg,tone:muted,weight:bold} Textarea{value,rows,onInput} Icon{name:chevron-left|chevron-down|check}
ui/parts/account.tsx is an older parts file: colours are allowed there.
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

Below are the files and then 19 separate requests. Treat every request on its own: each one starts from the files exactly as shown, as if the others did not exist. Answer each under a heading line "## <number>" with nothing but the commands above. No explanations.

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

--- ui/theme.css
theme1|@theme {
--color-2|  --color-*: initial;
--color-canvas3|  --color-canvas: #f7f5f1;
--color-surface4|  --color-surface: #ffffff;
--color-raised5|  --color-raised: #efece6;
--color-line6|  --color-line: #dcd7cd;
--color-ink7|  --color-ink: #23201b;
--color-ink-muted8|  --color-ink-muted: #6d675d;
--color-accent9|  --color-accent: #1f6f5c;
--color-accent-strong10|  --color-accent-strong: #17574a;
--color-on-accent11|  --color-on-accent: #ffffff;
--radius-control12|  --radius-control: 8px;
--radius-card13|  --radius-card: 12px;
--text-meta14|  --text-meta: 0.875rem;
--text-body15|  --text-body: 1rem;
line16|}

--- ui/parts/account.tsx
import1|import { createEffect, createSignal, createUniqueId, flush, onSettled, untrack } from "solid-js";
import2a|import { style } from "stillwind/solid";
|
popover4|/** 開閉の状態を popover に反映し、開いている間だけ外側のクリックと Escape で閉じる。 */
function5|function createPopup(options: {
open6|  open: () => boolean;
close7|  close: () => void;
root8|  root: () => HTMLElement;
panel9|  panel: () => HTMLElement;
line10|}) {
createEffect11|  createEffect(options.open, (isOpen) => {
options12|    options.panel().togglePopover(isOpen);
if13|    if (!isOpen) return undefined;
|
const15|    const onPointerDown = (event: PointerEvent) => {
if16a|      if (!options.root().contains(event.target as Node)) options.close();
line17|    };
const18a|    const onKeyDown = (event: KeyboardEvent) => {
if19|      if (event.key !== "Escape") return;
event20|      event.preventDefault();
options21|      options.close();
line22|    };
document23|    document.addEventListener("pointerdown", onPointerDown);
document24a|    document.addEventListener("keydown", onKeyDown);
return25|    return () => {
document26b|      document.removeEventListener("pointerdown", onPointerDown);
document27|      document.removeEventListener("keydown", onKeyDown);
line28|    };
line29a|  });
line30b|}
|
function32|function Icon(props: { path: string }) {
return33|  return (
svg34|    <svg
viewBox35|      viewBox="0 0 16 16"
fill36|      fill="none"
stroke37|      stroke="currentColor"
stroke-width38|      stroke-width="1.5"
stroke-linecap39|      stroke-linecap="round"
stroke-linejoin40|      stroke-linejoin="round"
aria-hidden41|      aria-hidden="true"
style42|      {...style("size-4 shrink-0")}
line43|    >
path44|      <path d={props.path} />
|    </svg>
line46a|  );
line47|}
|
export49|export function PlanSelect(props: {
label50|  label: string;
items51|  items: { value: string; label: string }[];
value52|  value?: string;
open53|  open?: boolean;
onChange54|  onChange?: (value: string) => void;
line55|}) {
const56|  const id = createUniqueId();
const57a|  const labelId = `plan-label-${id}`;
const58b|  const listId = `plan-list-${id}`;
const59c|  const anchor = `--plan-${id}`;
const60|  const optionId = (index: number) => `plan-option-${id}-${index}`;
|
let62|  let root!: HTMLDivElement;
let63a|  let trigger!: HTMLButtonElement;
let64b|  let list!: HTMLUListElement;
let65c|  let typed = "";
let66|  let typedAt = 0;
|
const68|  const [value, setValue] = createSignal<string | undefined>(untrack(() => props.value));
const69a|  const [open, setOpen] = createSignal<boolean>(untrack(() => props.open ?? false));
const70b|  const [active, setActive] = createSignal<number>(
untrack71|    untrack(() =>
Math72|      Math.max(
073|        0,
props74|        props.items.findIndex((item) => item.value === props.value),
line75|      ),
line76a|    ),
line77b|  );
|
const79|  const selectedLabel = () => props.items.find((item) => item.value === value())?.label;
const80a|  const selectedIndex = () =>
Math81|    Math.max(
082|      0,
props83|      props.items.findIndex((item) => item.value === value()),
line84|    );
|
const86|  const close = () => setOpen(false);
|
createPopup88|  createPopup({ open, close, root: () => root, panel: () => list });
|
const90|  const moveTo = (index: number) => {
const91a|    const next = Math.min(Math.max(index, 0), props.items.length - 1);
setActive92|    setActive(next);
flush93|    flush();
list94|    list.children[next]?.scrollIntoView({ block: "nearest" });
line95|  };
|
const97|  const show = (index: number) => {
setOpen98|    setOpen(true);
moveTo99|    moveTo(index);
line100|  };
|
const102|  const choose = (index: number) => {
const103a|    const item = props.items[index];
const104b|    const changed = item !== undefined && item.value !== value();
close105|    close();
if106|    if (!changed) return;
setValue107|    setValue(item.value);
props108|    props.onChange?.(item.value);
line109|  };
|
const111|  const search = (event: KeyboardEvent) => {
typed112|    typed = event.timeStamp - typedAt > 500 ? event.key : typed + event.key;
typedAt113|    typedAt = event.timeStamp;
const114a|    const text = typed.toLowerCase();
const115|    const found = props.items.findIndex((item) => item.label.toLowerCase().startsWith(text));
if116|    if (found >= 0) show(found);
line117|  };
|
const119|  const onKeyDown = (event: KeyboardEvent) => {
if120|    if (event.metaKey || event.ctrlKey || event.isComposing) return;
const121a|    const isOpen = open();
switch122|    switch (event.key) {
case123|      case "ArrowDown":
event124|        event.preventDefault();
if125|        if (isOpen) moveTo(active() + 1);
else126|        else show(selectedIndex());
break127|        break;
case128|      case "ArrowUp":
event129|        event.preventDefault();
if130|        if (isOpen) moveTo(active() - 1);
else131|        else show(selectedIndex());
break132|        break;
case133|      case "Home":
event134|        event.preventDefault();
show135|        show(0);
break136|        break;
case137|      case "End":
event138|        event.preventDefault();
show139|        show(props.items.length - 1);
break140|        break;
case141|      case "Enter":
case142a|      case " ":
event143|        event.preventDefault();
if144|        if (isOpen) choose(active());
else145|        else show(selectedIndex());
break146|        break;
case147|      case "Tab":
if148|        if (isOpen) choose(active());
break149a|        break;
default150|      default:
if151a|        if (event.key.length === 1 && !event.altKey) search(event);
line152|    }
line153a|  };
|
return155|  return (
div156|    <div
ref157|      ref={(el) => {
root158|        root = el;
line159|      }}
style160|      {...style("flex w-full max-w-xs flex-col gap-2 text-body text-ink")}
line161a|    >
span162|      <span
id163|        id={labelId}
onClick164|        onClick={() => trigger.focus()}
style165|        {...style("text-meta font-medium text-ink-muted")}
line166|      >
props167|        {props.label}
|      </span>
button169|      <button
ref170|        ref={(el) => {
trigger171|          trigger = el;
line172|        }}
type173|        type="button"
role174|        role="combobox"
aria-labelledby175|        aria-labelledby={labelId}
aria-haspopup176|        aria-haspopup="listbox"
aria-expanded177|        aria-expanded={open() ? "true" : "false"}
aria-controls178|        aria-controls={listId}
aria-activedescendant179|        aria-activedescendant={open() ? optionId(active()) : undefined}
onMouseDown180|        onMouseDown={(event) => event.preventDefault()}
onClick181|        onClick={() => {
trigger182|          trigger.focus();
if183|          if (open()) close();
else184|          else show(selectedIndex());
line185|        }}
onKeyDown186|        onKeyDown={onKeyDown}
onBlur187|        onBlur={close}
style188|        {...style(
flex189|          "flex h-10 w-full items-center justify-between gap-3 rounded-md border border-raised bg-surface px-3 text-left transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-expanded:bg-raised",
line190|        )}
style191a|        style={`anchor-name:${anchor}`}
line192a|      >
span193|        <span {...style("min-w-0 flex-1 truncate")}>{selectedLabel() ?? "選択してください"}</span>
span194a|        <span {...style("text-ink-muted")}>
Icon195|          <Icon path="M4 6l4 4 4-4" />
|        </span>
|      </button>
ul198|      <ul
ref199|        ref={(el) => {
list200|          list = el;
line201|        }}
id202|        id={listId}
popover203|        popover="manual"
role204|        role="listbox"
aria-labelledby205|        aria-labelledby={labelId}
onMouseDown206|        onMouseDown={(event) => event.preventDefault()}
style207|        {...style(
inset-auto208|          "inset-auto my-1 max-h-72 overflow-y-auto rounded-lg border border-raised bg-surface p-1 text-body text-ink shadow-xl transition-opacity duration-150 motion-reduce:transition-none starting:opacity-0",
line209|        )}
style210a|        style={`position-anchor:${anchor};position-area:bottom span-right;position-try-fallbacks:flip-block;width:anchor-size(width)`}
line211a|      >
props212|        {props.items.map((item, index) => (
li213|          <li
id214|            id={optionId(index)}
role215|            role="option"
aria-selected216|            aria-selected={value() === item.value ? "true" : "false"}
data-active217|            data-active={active() === index ? "" : undefined}
onPointerMove218|            onPointerMove={() => setActive(index)}
onClick219|            onClick={() => {
trigger220|              trigger.focus();
choose221|              choose(index);
line222|            }}
style223|            {...style(
flex224|              "flex min-h-9 cursor-default items-center gap-3 rounded-md px-2 py-2 select-none data-active:bg-raised",
line225a|            )}
line226|          >
span227|            <span {...style("min-w-0 flex-1 truncate")}>{item.label}</span>
span228a|            <span {...style("text-accent")}>
value229|              {value() === item.value ? <Icon path="M3.5 8.5l3 3 6-7" /> : null}
|            </span>
|          </li>
line232|        ))}
|      </ul>
|    </div>
line235a|  );
line236|}
|
export238|export function DeleteDialog(props: { name: string; open?: boolean; onConfirm?: () => void }) {
const239|  const titleId = `delete-title-${createUniqueId()}`;
const240a|  const initiallyOpen = untrack(() => props.open ?? false);
|
let242|  let trigger!: HTMLButtonElement;
let243a|  let dialog!: HTMLDialogElement;
|
onSettled245|  onSettled(() => {
if246|    if (initiallyOpen && !dialog.open) dialog.showModal();
line247|  });
|
return249|  return (
line250a|    <>
button251|      <button
ref252|        ref={(el) => {
trigger253|          trigger = el;
line254|        }}
type255|        type="button"
aria-haspopup256|        aria-haspopup="dialog"
onClick257|        onClick={() => dialog.showModal()}
style258|        {...style(
inline-flex259|          "inline-flex h-10 items-center rounded-md border border-raised bg-surface px-4 text-body font-medium text-ink transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
line260|        )}
line261a|      >
line262b|        削除
|      </button>
dialog264|      <dialog
ref265|        ref={(el) => {
dialog266a|          dialog = el;
line267|        }}
role268|        role="alertdialog"
aria-labelledby269|        aria-labelledby={titleId}
onClose270|        onClose={() => trigger.focus()}
style271|        {...style(
m-auto272|          "m-auto w-80 max-w-full rounded-lg border border-raised bg-surface p-5 text-body text-ink shadow-xl transition-opacity duration-150 backdrop:bg-canvas/80 motion-reduce:transition-none starting:opacity-0",
line273|        )}
line274a|      >
h275|        <h2 id={titleId} {...style("font-semibold wrap-anywhere")}>
props276|          {props.name}を削除しますか？
|        </h2>
div278|        <div {...style("mt-6 flex justify-end gap-2")}>
button279|          <button
type280|            type="button"
onClick281|            onClick={() => dialog.close()}
style282|            {...style(
inline-flex283|              "inline-flex h-10 items-center rounded-md bg-raised px-4 font-medium text-ink transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
line284|            )}
line285a|          >
line286b|            キャンセル
|          </button>
button288|          <button
type289|            type="button"
onClick290|            onClick={() => {
dialog291|              dialog.close();
props292|              props.onConfirm?.();
line293|            }}
style294|            {...style(
inline-flex295|              "inline-flex h-10 items-center rounded-md bg-ink px-4 font-medium text-canvas transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
line296a|            )}
line297|          >
line298b|            削除する
|          </button>
|        </div>
|      </dialog>
|    </>
line303|  );
line304a|}
|
type306|type TrackAction = "next" | "like" | "share" | "delete";
|
const308|const trackActions: { action: TrackAction; label: string; icon: string }[] = [
action309|  { action: "next", label: "次に再生", icon: "M2.5 4h9M2.5 8h9M2.5 12h4M10 10v4.5l3.5-2.25z" },
line310|  {
action311a|    action: "like",
label312|    label: "お気に入りに追加",
icon313|    icon: "M8 13.5S2 10 2 5.9A3.2 3.2 0 0 1 8 4.4a3.2 3.2 0 0 1 6 1.5C14 10 8 13.5 8 13.5z",
line314|  },
action315|  { action: "share", label: "共有", icon: "M8 10V2M5 4.5L8 2l3 2.5M3.5 8v5.5h9V8" },
action316a|  { action: "delete", label: "削除", icon: "M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.6 9h6.8l.6-9" },
line317a|];
|
export319|export function TrackMenu(props: { open?: boolean; onAction?: (action: TrackAction) => void }) {
const320|  const id = createUniqueId();
const321a|  const menuId = `track-menu-${id}`;
const322b|  const anchor = `--track-${id}`;
|
let324|  let root!: HTMLDivElement;
let325a|  let trigger!: HTMLButtonElement;
let326b|  let menu!: HTMLDivElement;
const327|  const items: HTMLButtonElement[] = [];
|
const329a|  const [open, setOpen] = createSignal<boolean>(untrack(() => props.open ?? false));
|
const331|  const close = () => {
if332|    if (menu.contains(document.activeElement)) trigger.focus();
setOpen333|    setOpen(false);
flush334|    flush();
line335|  };
|
createPopup337|  createPopup({ open, close, root: () => root, panel: () => menu });
|
const339|  const show = (target: () => HTMLElement | undefined) => {
setOpen340|    setOpen(true);
flush341|    flush();
target342|    target()?.focus();
line343|  };
|
const345|  const onMenuKeyDown = (event: KeyboardEvent) => {
const346a|    const current = items.findIndex((item) => item === document.activeElement);
const347b|    const last = items.length - 1;
switch348|    switch (event.key) {
case349|      case "ArrowDown":
event350|        event.preventDefault();
items351|        items[current >= last ? 0 : current + 1]?.focus();
break352|        break;
case353|      case "ArrowUp":
event354|        event.preventDefault();
items355|        items[current <= 0 ? last : current - 1]?.focus();
break356|        break;
case357|      case "Home":
event358|        event.preventDefault();
items359|        items[0]?.focus();
break360|        break;
case361|      case "End":
event362|        event.preventDefault();
items363|        items[last]?.focus();
break364|        break;
case365|      case "Tab":
line366|        // フォーカスをボタンへ戻してから閉じ、その前後へブラウザに移動させる。
close367|        close();
break368|        break;
line369a|    }
line370|  };
|
return372|  return (
div373|    <div
ref374|      ref={(el) => {
root375|        root = el;
line376|      }}
style377|      {...style("inline-flex")}
line378a|    >
button379|      <button
ref380|        ref={(el) => {
trigger381|          trigger = el;
line382|        }}
type383|        type="button"
aria-label384|        aria-label="曲の操作"
aria-haspopup385|        aria-haspopup="menu"
aria-expanded386|        aria-expanded={open() ? "true" : "false"}
aria-controls387|        aria-controls={menuId}
onClick388|        onClick={(event) => {
if389|          if (open()) close();
line390|          // キーボードで開いたときだけ、最初の項目を選んだ状態にする。
else391|          else show(() => (event.detail === 0 ? items[0] : menu));
line392a|        }}
onKeyDown393|        onKeyDown={(event) => {
if394|          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
event395|          event.preventDefault();
const396|          const index = event.key === "ArrowDown" ? 0 : items.length - 1;
show397|          show(() => items[index]);
line398|        }}
style399|        {...style(
inline-flex400|          "inline-flex size-10 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-raised hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-expanded:bg-raised aria-expanded:text-ink",
line401a|        )}
style402a|        style={`anchor-name:${anchor}`}
line403|      >
svg404|        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" {...style("size-4")}>
circle405|          <circle cx="3" cy="8" r="1.4" />
circle406a|          <circle cx="8" cy="8" r="1.4" />
circle407b|          <circle cx="13" cy="8" r="1.4" />
|        </svg>
|      </button>
div410|      <div
ref411|        ref={(el) => {
menu412|          menu = el;
line413|        }}
id414|        id={menuId}
popover415|        popover="manual"
role416|        role="menu"
aria-label417|        aria-label="曲の操作"
tabindex418|        tabindex={-1}
onKeyDown419|        onKeyDown={onMenuKeyDown}
style420|        {...style(
inset-auto421|          "inset-auto my-1 w-56 rounded-lg border border-raised bg-surface p-1 text-body text-ink shadow-xl outline-none transition-opacity duration-150 motion-reduce:transition-none starting:opacity-0",
line422|        )}
style423a|        style={`position-anchor:${anchor};position-area:bottom span-left;position-try-fallbacks:flip-inline,flip-block,flip-block flip-inline`}
line424a|      >
trackActions425|        {trackActions.map((item, index) => (
line426|          <>
item427|            {item.action === "delete" ? (
div428|              <div role="separator" {...style("my-1 border-t border-raised")} />
null429|            ) : null}
button430|            <button
ref431|              ref={(el) => {
items432|                items[index] = el;
line433|              }}
type434|              type="button"
role435|              role="menuitem"
tabindex436|              tabindex={-1}
onPointerMove437|              onPointerMove={() => items[index]?.focus({ preventScroll: true })}
onPointerLeave438|              onPointerLeave={() => {
if439|                if (open()) menu.focus({ preventScroll: true });
line440|              }}
onClick441|              onClick={() => {
close442|                close();
props443|                props.onAction?.(item.action);
line444|              }}
style445|              {...style(
flex446|                "flex h-9 w-full items-center gap-3 rounded-md px-2 text-left outline-none select-none focus:bg-raised",
line447a|              )}
line448|            >
span449|              <span {...style("text-ink-muted")}>
Icon450|                <Icon path={item.icon} />
|              </span>
item452|              {item.label}
|            </button>
|          </>
line455|        ))}
|      </div>
|    </div>
line458a|  );
line459|}
|
type461|type SettingsTab = "playback" | "display";
|
const463|const settingsTabs: { key: SettingsTab; label: string }[] = [
key464|  { key: "playback", label: "再生" },
key465a|  { key: "display", label: "表示" },
line466|];
|
export468|export function SettingsTabs(props: { autoplay: boolean; onAutoplay?: (on: boolean) => void }) {
const469|  const id = createUniqueId();
const470a|  const tabId = (key: SettingsTab) => `settings-tab-${id}-${key}`;
const471b|  const panelId = (key: SettingsTab) => `settings-panel-${id}-${key}`;
const472c|  const switchId = `settings-autoplay-${id}`;
const473|  const switchLabelId = `settings-autoplay-label-${id}`;
|
const475a|  const buttons: HTMLButtonElement[] = [];
|
const477|  const [tab, setTab] = createSignal<SettingsTab>("playback");
const478b|  const [autoplay, setAutoplay] = createSignal<boolean>(untrack(() => props.autoplay));
|
const480a|  const onKeyDown = (event: KeyboardEvent) => {
const481|    const count = settingsTabs.length;
const482b|    const current = settingsTabs.findIndex((item) => item.key === tab());
let483|    let next: number;
if484|    if (event.key === "ArrowRight") next = (current + 1) % count;
else485|    else if (event.key === "ArrowLeft") next = (current - 1 + count) % count;
else486a|    else if (event.key === "Home") next = 0;
else487b|    else if (event.key === "End") next = count - 1;
else488c|    else return;
|
const490|    const target = settingsTabs[next];
if491|    if (!target) return;
event492|    event.preventDefault();
setTab493|    setTab(target.key);
buttons494|    buttons[next]?.focus();
line495|  };
|
return497|  return (
div498|    <div {...style("flex w-full max-w-md flex-col gap-3 text-body text-ink")}>
div499a|      <div
role500|        role="tablist"
aria-label501|        aria-label="設定"
onKeyDown502|        onKeyDown={onKeyDown}
style503|        {...style("grid grid-cols-2 gap-1 rounded-lg bg-surface p-1")}
line504|      >
settingsTabs505|        {settingsTabs.map((item, index) => (
button506|          <button
ref507|            ref={(el) => {
buttons508|              buttons[index] = el;
line509|            }}
type510|            type="button"
role511|            role="tab"
id512|            id={tabId(item.key)}
aria-selected513|            aria-selected={tab() === item.key ? "true" : "false"}
aria-controls514|            aria-controls={panelId(item.key)}
tabindex515|            tabindex={tab() === item.key ? 0 : -1}
onClick516|            onClick={() => setTab(item.key)}
style517|            {...style(
h-9518|              "h-9 rounded-md px-3 font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-selected:bg-raised aria-selected:text-ink",
line519|            )}
line520a|          >
item521|            {item.label}
|          </button>
line523|        ))}
|      </div>
|
div526|      <div
role527|        role="tabpanel"
id528|        id={panelId("playback")}
aria-labelledby529|        aria-labelledby={tabId("playback")}
hidden530|        hidden={tab() !== "playback"}
style531|        {...style("rounded-lg bg-surface px-4 py-3")}
line532|      >
div533|        <div {...style("flex min-h-8 items-center justify-between gap-4")}>
label534|          <label id={switchLabelId} for={switchId} {...style("flex-1 select-none")}>
line535a|            自動再生
|          </label>
button537|          <button
type538|            type="button"
role539|            role="switch"
id540|            id={switchId}
aria-labelledby541|            aria-labelledby={switchLabelId}
aria-checked542|            aria-checked={autoplay() ? "true" : "false"}
onClick543|            onClick={() => {
const544|              const next = !autoplay();
setAutoplay545|              setAutoplay(next);
props546|              props.onAutoplay?.(next);
line547|            }}
style548|            {...style(
h-6549|              "h-6 w-11 shrink-0 rounded-lg bg-raised p-1 transition-colors before:block before:size-4 before:rounded-md before:bg-ink-muted before:transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-checked:bg-accent aria-checked:before:translate-x-5 aria-checked:before:bg-ink motion-reduce:before:transition-none",
line550a|            )}
line551|          />
|        </div>
|      </div>
|
div555|      <div
role556|        role="tabpanel"
id557|        id={panelId("display")}
aria-labelledby558|        aria-labelledby={tabId("display")}
tabindex559|        tabindex={0}
hidden560|        hidden={tab() !== "display"}
style561|        {...style(
rounded-lg562|          "rounded-lg bg-surface px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
line563|        )}
line564a|      >
p565|        <p {...style("text-ink-muted")}>画面の見た目に関する設定です。</p>
|      </div>
|    </div>
line568|  );
line569a|}

Requests (with the place the user pointed at)
1. ui/screens/Reserve/Reserve.tsx Button154: ここのボタンだけ大きくして
2. ui/screens/Reserve/Reserve.tsx Card79: このプランを一番上に出して。見た目は変えない
3. ui/screens/Reserve/Reserve.tsx section116: この欄はいらない
4. ui/screens/Reserve/Reserve.tsx Button154: ボタンの角をもっと丸く。どの画面のボタンも同じように。カードはそのまま
5. ui/screens/Reserve/Reserve.tsx section96, section106: 日付と人数を横に並べて。スマホでは縦のまま
6. ui/screens/Reserve/Reserve.tsx header31: 写真の上に「一覧へ戻る」を付けて。押したことは外へ伝えるだけ
7. ui/screens/Reserve/Reserve.tsx Card53, Card66, Card79: 3つとも「詳しく見る」を「プランの詳細」に変えて
8. ui/screens/Reserve/Reserve.tsx div150: 合計の下に小さく「税・サービス料込み」と入れて。スマホの方の合計にも
9. ui/screens/Reserve/Reserve.tsx aside129: この箱、中の余白をもう少し詰めて
10. ui/screens/Reserve/Reserve.tsx div133a: 内訳は最初は閉じておいて、押したら開くようにして
11. ui/screens/Reserve/Reserve.tsx Card118: カードの枠をなくして、中身だけにして
12. ui/screens/Reserve/Reserve.tsx Loading52: 読込中は、3枚のカードが並んでいる形の灰色の板にして
13. ui/parts/account.tsx button379: このメニュー、下キーで一番下まで行ったら先頭に戻らず、そこで止まって。上キーも同じように
14. ui/parts/account.tsx div410: メニューを開いたまま英字のキーを押したら、label がその字で始まる項目へ移るようにして。大文字小文字は区別しない
15. ui/parts/account.tsx div410: メニューの並びで「共有」を一番上に
16. ui/parts/account.tsx div410: Home キーと End キーの動きはいらない
17. ui/parts/account.tsx button430: 項目を押しても、メニューを開いたままにして
18. ui/theme.css --color-2: 端末が暗い設定のときは、暗い配色に切り替わるようにして
19. ui/theme.css --radius-control12: 角丸を2つとも少し小さく
