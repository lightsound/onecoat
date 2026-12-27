import { createSignal, For, Show } from "solid-js";
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from "@ui-sdk/solid/dialog";
import { Button } from "../../parts/Button";
import type { Text } from "./Tournament.text";
import type { Report, ReportInput } from "./Tournament.types";
export function ReportDialog(props: { t: Text; report: Report; onClose: () => void; onSend: (input: ReportInput) => void }) {
  const [scores, setScores] = createSignal<[number, number]>([0, 0]);
  const [winnerId, setWinnerId] = createSignal<string | null>(null);
  const error = () => { const s = props.report.status; return s === "idle" || s === "sending" ? null : props.t.reportError[s]; };
  const setScore = (i: number, value: string) => setScores((s) => (i === 0 ? [Number(value), s[1]] : [s[0], Number(value)]));
  return (
    <Dialog open onOpenChange={(open) => { if (!open) props.onClose(); }}>
      <DialogBackdrop class="fixed inset-0 bg-ink/40" />
      <DialogContent class="fixed inset-0 m-auto h-fit w-[min(24rem,calc(100vw-2rem))] rounded-box bg-panel p-5 text-ink shadow-window">
        <form class="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); props.onSend({ matchId: props.report.match.id, winnerId: winnerId(), scores: scores() }); }}>
          <DialogTitle class="text-lg font-semibold">{props.t.report}</DialogTitle>
          <fieldset class="flex flex-col gap-2">
            <legend class="mb-1 text-sm text-sub">{props.t.winner}</legend>
            <For each={props.report.match.players} keyed={false}>{(player, i) => (
              <div class="flex items-center gap-2">
                <label class="flex min-w-0 flex-1 items-center gap-2 text-sm">
                  <input type="radio" name="winner" required checked={!!player() && winnerId() === player()!.id} onChange={() => setWinnerId(player()?.id ?? null)} />
                  <span class="truncate" title={player()?.name}>{player()?.name ?? props.t.undecided}</span>
                </label>
                <input type="number" min="0" required value={scores()[i]} aria-label={props.t.score(player()?.name ?? props.t.undecided)} onInput={(e) => setScore(i, e.currentTarget.value)}
                  class="w-20 rounded-box border border-line px-2 py-1 text-right tabular-nums" />
              </div>
            )}</For>
          </fieldset>
          <Show when={error()}><p role="alert" class="text-sm text-alert">{error()}</p></Show>
          <div class="flex justify-end gap-2">
            <Button onClick={props.onClose}>{props.t.cancel}</Button>
            <Button kind="main" type="submit" disabled={props.report.status === "sending"}>{props.report.status === "sending" ? props.t.sending : props.t.send}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
