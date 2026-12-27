import { createMemo, Show } from "solid-js";
import { readLooks, writeLooked } from "../../data/link";
import { writeLook } from "../../data/look";
import { readMirror } from "../../data/mirror";
import { Frame } from "../../ui/parts/Frame";
import { frameUrl } from "../rules";
/** 確かめ用の窓（人には見せない）。本体に頼まれた画面を、元の大きさの枠で開き直し、見た目を調べて、結果を返す（11番） */
export default function Check() {
  const mirror = createMemo(() => readMirror(), { loadingValue: null });
  const job = createMemo(() => readLooks(), { loadingValue: null });
  // 頼まれるたびに、枠を作り直す（前の画面の状態を引きずらない）
  const src = createMemo(() => {
    const now = job();
    return now ? { n: now.n, want: now.want, url: frameUrl(mirror(), "check", now.path) } : null;
  });
  return (
    <Show when={src()} keyed>
      {(now) => (
        <Show when={now.url} keyed>
          {(url) => (
            <Frame
              src={url}
              title="check"
              x={0}
              y={0}
              z={1}
              w={1200}
              h={800}
              ref={(el) => {
                void writeLook(() => el.contentWindow, now.n, now.want).then((bad) => bad && writeLooked(now.n, bad));
              }}
            />
          )}
        </Show>
      )}
    </Show>
  );
}
