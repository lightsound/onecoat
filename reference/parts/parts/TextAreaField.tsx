import { Textarea } from "@ui-sdk/solid/textarea";
import { FormField } from "./FormField";
/** 何行も書ける入力欄。hint は「12 / 200」のような補足 */
export function TextAreaField(props: { name: string; label: string; error: string | null; hint?: string; onEdit: (value: string) => void }) {
  return (
    <FormField name={props.name} label={props.label} error={props.error} hint={props.hint}>
      <Textarea rows={4} onValueChange={(value) => props.onEdit(value)} class="control-box" />
    </FormField>
  );
}
