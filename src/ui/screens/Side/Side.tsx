import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/solid/tabs";
import { createSignal, Show } from "solid-js";
import { Button } from "../../parts/Button";
import { FileTree } from "../../parts/FileTree";
import { Field } from "../../parts/Field";
import { Hint } from "../../parts/Hint";
import { LongList } from "../../parts/LongList";
import { AskCard } from "../../parts/AskCard";
import { TabName } from "../../parts/TabName";
import type { Ask, FileNode, Target } from "../../types";
import { text } from "./Side.text";
export default function Side(props: {
  lang: "ja" | "en";
  asks: readonly Ask[];
  files: readonly FileNode[];
  /** 指している所。あれば、次の頼みはその所への頼みになる */
  target?: Target | null;
  /** 相談の一覧を読めなかった */
  asksLost?: boolean;
  /** ツールが書いたコードの知らせを読めなかった */
  codeLost?: boolean;
  onAsk: (text: string) => void;
  onUndo: (id: string) => void;
  onLink: (href: string) => void;
  onPick: (path: string) => void;
}) {
  const t = () => text[props.lang];
  const [draft, setDraft] = createSignal("");
  return (
    <Tabs defaultValue="chat" class="flex h-full flex-col">
      <TabsList aria-label={t().panel} class="flex gap-1 p-2">
        <TabsTab value="chat">
          <TabName>{t().chat}</TabName>
        </TabsTab>
        <TabsTab value="files">
          <TabName>{t().files}</TabName>
        </TabsTab>
      </TabsList>
      <TabsPanel value="chat" class="flex min-h-0 flex-1 flex-col gap-2 p-3">
        <LongList rows={props.asks}>
          {(a) => (
            <AskCard title={a.asked} state={t().state[a.state]} tone={a.state} said={a.said} onLink={props.onLink}>
              <Show when={a.state === "done"}>
                <Button onClick={() => props.onUndo(a.id)}>{t().undo}</Button>
              </Show>
              <Show when={a.unlooked}>
                <Hint>{t().unlooked}</Hint>
              </Show>
              <Show when={a.kept}>
                <Hint tone="alert">{t().kept}</Hint>
              </Show>
            </AskCard>
          )}
        </LongList>
        <Show when={props.asksLost}>
          <Hint tone="alert">{t().asksLost}</Hint>
        </Show>
        <Show when={props.codeLost}>
          <Hint tone="alert">{t().codeLost}</Hint>
        </Show>
        <Show when={props.target}>{(at) => <Hint>{t().target(at().file, at().line)}</Hint>}</Show>
        <form
          class="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft().trim()) return;
            props.onAsk(draft());
            setDraft("");
          }}
        >
          <Field label={t().ask} value={draft()} onInput={setDraft} />
          <Button kind="main" type="submit">
            {t().send}
          </Button>
        </form>
      </TabsPanel>
      <TabsPanel value="files" class="min-h-0 flex-1 overflow-y-auto p-3">
        <FileTree nodes={props.files} label={t().files} count={t().screens} onPick={props.onPick} />
      </TabsPanel>
    </Tabs>
  );
}
