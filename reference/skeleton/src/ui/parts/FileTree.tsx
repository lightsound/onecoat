import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/solid/tree";
import { For, Show } from "solid-js";
import type { FileNode } from "../types";
function Rows(props: { nodes: readonly FileNode[]; count: (n: number) => string }) {
  return (
    <For each={props.nodes}>
      {(n) => (
        <TreeItem value={n.path} branch={n.children !== undefined}>
          <TreeItemLabel class="flex min-h-8 items-center gap-2 rounded-box px-2 text-sm data-selected:bg-soft">
            <Show when={n.children}>
              <TreeItemIndicator class="text-sub transition-transform data-expanded:rotate-90">›</TreeItemIndicator>
            </Show>
            <span class="truncate">{n.name}</span>
            <Show when={n.screens.length > 0}>
              <span class="ml-auto text-xs text-sub">{props.count(n.screens.length)}</span>
            </Show>
          </TreeItemLabel>
          <Show when={n.children}>
            {(c) => (
              <TreeGroup class="pl-4">
                <Rows nodes={c()} count={props.count} />
              </TreeGroup>
            )}
          </Show>
        </TreeItem>
      )}
    </For>
  );
}
export function FileTree(props: { nodes: readonly FileNode[]; label: string; count: (n: number) => string; onPick: (path: string) => void }) {
  return (
    <Tree
      aria-label={props.label}
      defaultExpanded={["src/ui"]}
      onValueChange={(v) => {
        if (typeof v === "string") props.onPick(v);
      }}
    >
      <Rows nodes={props.nodes} count={props.count} />
    </Tree>
  );
}
