import { Show } from "solid-js";
import { count, createForm } from "../../lib/form";
import { Alert } from "../../parts/Alert";
import { Button } from "../../parts/Button";
import { DateField, TimeField } from "../../parts/DateField";
import { SelectField } from "../../parts/SelectField";
import { TextAreaField } from "../../parts/TextAreaField";
import { TextField } from "../../parts/TextField";
import { Title } from "../../parts/Title";
import { check, EMPTY } from "./check";
import { text, type Problem } from "./CreateTournament.text";
import type { Props } from "./CreateTournament.types";
const GAMES = ["sf6", "tekken8", "other"] as const;
export default function CreateTournament(props: Props) {
  const t = () => text[props.lang], sending = () => props.status === "sending";
  const { value, field, submit } = createForm(EMPTY, (d) => check(d, props.today), (p: Problem) => t().problem[p], () => ({ name: props.status === "nameTaken" ? "nameTaken" : null }));
  const name = field("name");
  const send = submit((d) => { if (d.game && !sending()) props.onSend({ ...d, game: d.game, name: d.name.trim(), seats: Number(d.seats), email: d.email.trim() || null }); });
  return (
    <form novalidate class="mx-auto flex max-w-xl flex-col gap-2 p-4" onSubmit={send}>
      <Title>{t().title}</Title>
      <TextField {...name} label={t().label.name} onEdit={(v) => { name.onEdit(v); if (props.status === "nameTaken") props.onNameEdit(); }} />
      <SelectField {...field("game")} label={t().label.game} placeholder={t().gamePlaceholder} value={value().game} options={GAMES.map((game) => ({ value: game, label: t().game[game] }))} />
      <div class="grid gap-x-5 gap-y-2 sm:grid-cols-2">
        <DateField {...field("date")} lang={props.lang} label={t().label.date} />
        <TimeField {...field("time")} lang={props.lang} label={t().label.time} />
      </div>
      <TextField {...field("seats")} type="number" label={t().label.seats} initial={EMPTY.seats} />
      <TextField {...field("email")} type="email" autocomplete="email" label={t().label.email} />
      <TextAreaField {...field("note")} label={t().label.note} hint={t().noteCount(count(value().note), 200)} />
      <div class="flex flex-wrap items-center justify-end gap-3">
        <Show when={props.status === "offline"}><Alert>{t().offline}</Alert></Show>
        <Button kind="main" type="submit" disabled={sending()}>{sending() ? t().creating : t().create}</Button>
      </div>
    </form>
  );
}
