import { createToaster, Toast, ToastAction, ToastClose, ToastRegion, ToastTitle } from "@ui-sdk/solid/toast";
import { createEffect } from "solid-js";
export type Notice = { id: string; text: string; tone: "done" | "failed"; action?: { label: string; onPress: () => void } };
/** 画面の下に少しの間だけ出るお知らせ。何を出すかは値で受け取る */
export function Notices(props: { label: string; close: string; items: Notice[]; onGone: (id: string) => void }) {
  const toaster = createToaster();
  const shown = new Map<string, string>();
  createEffect(() => props.items, (items) => {
    for (const n of items) {
      if (shown.get(n.id) === n.text) continue;
      shown.set(n.id, n.text);
      toaster(n.text, { id: n.id, type: n.tone === "failed" ? "error" : "success", action: n.action ? { label: n.action.label, onAction: n.action.onPress } : undefined, duration: n.tone === "failed" ? Infinity : undefined, onDismiss: () => { props.onGone(n.id); } });
    }
    for (const id of [...shown.keys()]) if (!items.some((n) => n.id === id)) { shown.delete(id); toaster.dismiss(id); }
  });
  return (
    <ToastRegion toaster={toaster} aria-label={props.label} align="center" class="flex w-full max-w-96 flex-col-reverse gap-2 px-4 pb-4">
      {() => (
        <Toast class="flex items-center gap-3 rounded-box bg-ink px-4 py-3 text-sm text-panel shadow-window transition-opacity data-starting-style:opacity-0 data-ending-style:opacity-0">
          <span class="icon-[lucide--circle-check] shrink-0 not-in-data-[type=success]:hidden" /><span class="icon-[lucide--circle-alert] shrink-0 not-in-data-[type=error]:hidden" />
          <ToastTitle class="min-w-0 flex-1" /><ToastAction class="font-semibold underline underline-offset-2" /><ToastClose aria-label={props.close} class="grid size-6 shrink-0 place-items-center rounded-box"><span class="icon-[lucide--x]" /></ToastClose>
        </Toast>
      )}
    </ToastRegion>
  );
}
