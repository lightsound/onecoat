import { CalendarDay, CalendarGrid, CalendarHeading, CalendarNext, CalendarPrevious, CalendarWeekday, CalendarWeekdays, CalendarWeeks, DatePicker, DatePickerContent, DatePickerInput, DatePickerTrigger } from "@ui-sdk/solid/date-picker";
import { TimeInput } from "@ui-sdk/solid/time-input";
import { Show } from "solid-js";
import type { Lang } from "../types";
import { text } from "./DateField.text";
import { FormField } from "./FormField";
type Common = { lang: Lang; name: string; label: string; error: string | null; initial?: string; onEdit: (value: string) => void };
/** 日付の欄。打つことも、カレンダーから選ぶこともできる。値は 2026-12-26 の形。無い日付は、直さずに文を出す */
export function DateField(props: Common) {
  const t = () => text[props.lang];
  return (
    <DatePicker locale={t().locale} defaultValue={props.initial || null} onValueChange={(v) => props.onEdit(typeof v === "string" ? v : "")}>
      {(state) => (
        <FormField name={props.name} label={props.label} error={state.invalid ? t().unreadable : props.error}>
          <div class="flex gap-1">
            <DatePickerInput placeholder={t().example} class="control-box" />
            <DatePickerTrigger aria-label={t().open} class="grid size-11 shrink-0 place-items-center rounded-box border border-line bg-panel text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"><span class="icon-[lucide--calendar]" /></DatePickerTrigger>
          </div>
          <DatePickerContent aria-label={t().open} class="rounded-box border border-line bg-panel p-3 text-ink shadow-window">
            <div class="mb-2 flex items-center justify-between"><CalendarPrevious class="grid size-9 place-items-center rounded-box text-ink outline-offset-2 hover:bg-win focus-visible:outline-2 focus-visible:outline-accent" aria-label={t().previous}><span class="icon-[lucide--chevron-left]" /></CalendarPrevious><CalendarHeading class="text-sm font-semibold" /><CalendarNext class="grid size-9 place-items-center rounded-box text-ink outline-offset-2 hover:bg-win focus-visible:outline-2 focus-visible:outline-accent" aria-label={t().next}><span class="icon-[lucide--chevron-right]" /></CalendarNext></div>
            <CalendarGrid class="text-sm"><CalendarWeekdays>{(index) => <CalendarWeekday index={index} class="size-9 text-xs font-normal text-sub" />}</CalendarWeekdays>
              <CalendarWeeks>{(cell) => <CalendarDay value={cell.date} class="size-9 rounded-box text-center tabular-nums outline-offset-0 hover:bg-win focus-visible:outline-2 focus-visible:outline-accent data-selected:bg-accent data-selected:text-accent-ink data-today:font-bold data-outside:text-sub data-disabled:opacity-40">{(day) => parseInt(day.label)}</CalendarDay>}</CalendarWeeks></CalendarGrid>
          </DatePickerContent>
        </FormField>
      )}
    </DatePicker>
  );
}
/** 時刻の欄。書き方は言語に合わせる。値は 19:00 の形 */
export function TimeField(props: Common) {
  let now = props.initial || null; // 言語が替わると欄を作り直すので、今の値を渡す
  return (
    <FormField name={props.name} label={props.label} error={props.error}>
      <Show when={props.lang} keyed>{(lang) => <TimeInput locale={text[lang].locale} defaultValue={now} onValueChange={(v) => { now = v; props.onEdit(v ?? ""); }} aria-invalid={props.error ? "true" : undefined} tabindex="-1" class="control-box flex items-center tabular-nums focus-within:outline-2 focus-within:outline-accent [&_[data-slot=time-input-segment]]:w-auto" />}</Show>
    </FormField>
  );
}
