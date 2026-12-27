import type { Element as View } from "solid-js";
import { Match, Show, Switch } from "solid-js";
import type { Arrival, Lang } from "../types";
import { text } from "./Arrived.text";
import { Button } from "./Button";
import { Notice } from "./Notice";
/** 届いたときだけ中身を出す。読み込み中と失敗と切断は、どの画面でもここが出す */
export function Arrived<T>(props: { lang: Lang; from: Arrival<T>; missing: View; onRetry: () => void; children: (value: () => T) => View }) {
  const t = () => text[props.lang];
  const ready = () => (props.from.is === "ready" ? props.from : null);
  const retry = () => <Button onClick={props.onRetry}>{t().retry}</Button>;
  return (
    <Switch>
      <Match when={props.from.is === "loading"}><Notice title={t().loading} /></Match>
      <Match when={props.from.is === "failed"}><Notice title={t().failed}>{retry()}</Notice></Match>
      <Match when={props.from.is === "missing"}>{props.missing}</Match>
      <Match when={ready()}>{(r) => (
        <>
          <Show when={r().lost}><p role="status" class="flex items-center justify-center gap-3 p-2 text-sm text-alert">{t().lost}{retry()}</p></Show>
          {props.children(() => r().value)}
        </>
      )}</Match>
    </Switch>
  );
}
