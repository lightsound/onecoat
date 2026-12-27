import { Field, FieldDescription, FieldError, FieldLabel } from "@ui-sdk/solid/field";
import type { Element as View } from "solid-js";
import { Show } from "solid-js";
/** 欄の名前、入力、補足、間違いの文を1組にして結び付ける。error が null でない間だけ、間違いとして見せる。文の場所は空けておき、文が出入りしてもボタンが動かないようにする */
export function FormField(props: { name: string; label: string; error: string | null; hint?: string; children: View }) {
  return (
    <Field name={props.name} invalid={props.error !== null} class="flex min-w-0 flex-col gap-1">
      <FieldLabel class="text-sm font-medium text-ink">{props.label}</FieldLabel>
      {props.children}
      <div class="min-h-5">
        <Show when={props.hint}><FieldDescription class="float-right text-xs tabular-nums text-sub">{props.hint}</FieldDescription></Show>
        <FieldError match={props.error !== null} class="text-sm text-alert">{props.error ?? ""}</FieldError>
      </div>
    </Field>
  );
}
