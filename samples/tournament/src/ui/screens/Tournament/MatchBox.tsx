import { For, Show } from "solid-js";
import { Badge } from "../../parts/Badge";
import type { Text } from "./Tournament.text";
import type { MatchCard } from "./Tournament.types";
export function MatchBox(props: { t: Text; match: MatchCard; onOpen: () => void }) {
  const inside = () => (
    <>
      <span class="flex justify-between px-2 pt-1">
        <Badge tone={props.match.state === "ready" ? "live" : props.match.state === "finished" ? "done" : "quiet"}>{props.t.state[props.match.state]}</Badge>
      </span>
      <For each={props.match.players} keyed={false}>{(player, i) => (
        <span class={["flex items-center gap-2 px-2 text-sm leading-7", { "bg-win font-semibold": !!player() && player()!.id === props.match.winnerId, "text-sub": !player() }]}>
          <span class="min-w-0 flex-1 truncate" title={player()?.name}>{player()?.name ?? props.t.undecided}</span>
          <span class="tabular-nums">{props.match.scores?.[i]}</span>
        </span>
      )}</For>
    </>
  );
  return (
    <Show when={props.match.canReport} fallback={
      <div class={["h-full overflow-hidden rounded-box border border-line bg-panel shadow-box", { "opacity-60": props.match.state === "cancelled" }]}>{inside()}</div>
    }>
      <button type="button" title={props.t.report} onClick={() => props.onOpen()}
        class="block h-full w-full overflow-hidden rounded-box border border-accent bg-panel text-left shadow-box outline-offset-2 hover:bg-win focus-visible:outline-2 focus-visible:outline-accent">{inside()}</button>
    </Show>
  );
}
