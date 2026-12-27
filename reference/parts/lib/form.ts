import { createMemo, createSignal, flush } from "solid-js";
/** 入力の途中の値と、間違いを見せる時を持つ。押すまでは間違いを見せず、押したら最初の間違いへ移る。check は欄ごとの間違いの名前（無ければ null）、now は押す前でも見せる間違い */
export function createForm<V extends Record<string, unknown>, P extends string>(start: V, check: (value: V) => Partial<Record<keyof V, P | null>>, say: (problem: P) => string, now?: () => Partial<Record<keyof V, P | null>>) {
  const [value, setValue] = createSignal<V>(start as Exclude<V, Function>);
  const [tried, setTried] = createSignal(false);
  const problems = createMemo(() => check(value()));
  const field = <K extends keyof V & string>(name: K) => ({
    name,
    get error() { const p = (tried() ? problems()[name] : null) ?? now?.()[name]; return p ? say(p) : null; },
    onEdit: (next: V[K]) => { setValue((v) => ({ ...v, [name]: next }) as Exclude<V, Function>); },
  });
  const submit = (send: (value: V) => void) => (e: SubmitEvent & { currentTarget: HTMLFormElement }) => {
    const form = e.currentTarget;
    e.preventDefault(); setTried(true); flush();
    const first = form.querySelector<HTMLElement>("[aria-invalid=true]");
    if (first) first.focus(); else send(value());
  };
  return { value, field, submit };
}
/** 見た目の文字数。絵文字も1文字と数える */
export const count = (text: string) => [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)].length;
export const isEmail = (text: string) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(text);
export const within = (text: string, min: number, max: number) => text.trim() !== "" && Number.isInteger(Number(text)) && Number(text) >= min && Number(text) <= max;
