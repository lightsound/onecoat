import { Select, SelectContent, SelectItem, SelectItemIndicator, SelectTrigger, SelectValue } from "@ui-sdk/solid/select";
import { For } from "solid-js";
import { FormField } from "./FormField";
/** 一覧から1つ選ぶ欄。value が null の間は placeholder を出す */
export function SelectField<T extends string>(props: {
  name: string; label: string; error: string | null; placeholder: string; value: T | null; options: { value: T; label: string }[];
  required?: boolean; onEdit: (value: T | null) => void;
}) {
  const chosen = () => props.options.find((o) => o.value === props.value)?.label ?? props.placeholder;
  return (
    <FormField name={props.name} label={props.label} error={props.error}>
      <Select items={props.options} value={props.value} required={props.required} onValueChange={(value) => props.onEdit(value as T | null)}>
        <SelectTrigger class="control-box flex items-center justify-between gap-2 text-left data-placeholder:text-sub">
          <SelectValue class="min-w-0 truncate">{chosen()}</SelectValue>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-4 shrink-0 text-sub"><path d="m6 9 6 6 6-6" /></svg>
        </SelectTrigger>
        <SelectContent class="max-h-(--available-height) min-w-(--anchor-width) overflow-auto rounded-box border border-line bg-panel p-1 text-base text-ink shadow-window outline-none">
          <For each={props.options} keyed={(o) => o.value}>{(o) => (
            <SelectItem value={o().value} label={o().label} class="flex cursor-default items-center justify-between gap-3 rounded-box px-3 py-2 outline-none data-highlighted:bg-win data-selected:font-medium">
              {o().label}
              <SelectItemIndicator class="text-accent">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-4"><path d="M20 6 9 17l-5-5" /></svg>
              </SelectItemIndicator>
            </SelectItem>
          )}</For>
        </SelectContent>
      </Select>
    </FormField>
  );
}
