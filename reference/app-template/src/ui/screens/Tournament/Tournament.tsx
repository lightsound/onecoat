import { For, Show } from "solid-js";
import { Arrived } from "../../parts/Arrived";
import { Badge } from "../../parts/Badge";
import { Notice } from "../../parts/Notice";
import { BracketBoard } from "./BracketBoard";
import { ReportDialog } from "./ReportDialog";
import { text } from "./Tournament.text";
import type { Props } from "./Tournament.types";
export default function Tournament(props: Props) {
  const t = () => text[props.lang];
  return (
    <>
      <Arrived lang={props.lang} from={props.tournament} onRetry={props.onRetry} missing={<Notice title={t().notFound} hint={t().notFoundHint} />}>{(tour) => <div class="mx-auto flex max-w-6xl flex-col gap-4 p-4">
        <div class="flex flex-wrap items-baseline gap-x-3">
          <h1 class="min-w-0 text-2xl font-bold break-words">{tour().name}</h1>
          <Badge tone={tour().phase === "running" ? "live" : tour().phase === "finished" ? "done" : "quiet"}>{t().phase[tour().phase]}</Badge>
        </div>
        <Show when={tour().matches.length} fallback={<Notice title={t().noMatches} />}>
          <BracketBoard t={t()} matches={tour().matches} onReportOpen={props.onReportOpen} />
        </Show>
        <Show when={tour().standings.length}>
          <section class="rounded-box border border-line bg-panel p-4">
            <h2 class="mb-2 font-semibold">{t().standings}</h2>
            <ol class="flex flex-col gap-1">
              <For each={tour().standings} keyed={(s) => s.player.id}>{(s) => (
                <li class="flex items-baseline gap-3 text-sm">
                  <span class="w-10 tabular-nums text-sub">{t().rank(s().rank)}</span>
                  <span class="min-w-0 flex-1 truncate" title={s().player.name}>{s().player.name}</span>
                  <span class="tabular-nums text-sub">{t().record(s().wins, s().losses)}</span>
                </li>
              )}</For>
            </ol>
          </section>
        </Show>
      </div>}</Arrived>
      <Show when={props.report} keyed={false}>{(r) => (
        <ReportDialog t={t()} report={r()} onClose={props.onReportClose} onSend={props.onReportSend} />
      )}</Show>
    </>
  );
}
