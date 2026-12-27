import { Input } from "@ui-sdk/solid/input";
import { FormField } from "./FormField";
/** 1行の入力欄。数とメールもこれ。日付は DateField、時刻は TimeField */
export function TextField(props: {
  name: string; label: string; error: string | null; onEdit: (value: string) => void;
  type?: "text" | "number" | "email"; initial?: string; required?: boolean; min?: string; max?: string; autocomplete?: "off" | "email";
}) {
  return (
    <FormField name={props.name} label={props.label} error={props.error}>
      <Input type={props.type ?? "text"} defaultValue={props.initial} required={props.required} min={props.min} max={props.max}
        autocomplete={props.autocomplete ?? "off"} onValueChange={(value) => props.onEdit(value)} class="control-box" />
    </FormField>
  );
}
