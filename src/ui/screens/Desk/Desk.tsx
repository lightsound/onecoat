import type { Element as View } from "solid-js";
import { Panel } from "../../parts/Panel";
import { Stage } from "../../parts/Stage";
import { text } from "./Desk.text";
export default function Desk(props: {
  lang: "ja" | "en";
  canvasName: string;
  cells: readonly { id: string; x: number; y: number }[];
  side: View;
  frameOf?: (slot: number, id: string) => string | null;
  onReady?: (name: string) => void;
  /** ツールが書いたファイルの、今の指紋。届くたびに、全部の枠へ伝える */
  fresh?: { file: string; print: string } | null;
  onPoint?: (hit: { id: string; frame: Window; x: number; y: number } | null) => void;
}) {
  return (
    <div class="grid h-screen grid-cols-[1fr_22rem]">
      <Stage
        label={props.canvasName}
        cells={props.cells}
        frameOf={props.frameOf}
        failed={text[props.lang].cannotDraw}
        onReady={props.onReady}
        fresh={props.fresh}
        onPoint={props.onPoint}
      />
      <Panel>{props.side}</Panel>
    </div>
  );
}
