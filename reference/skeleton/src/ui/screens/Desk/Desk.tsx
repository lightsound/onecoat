import type { Element as View } from "solid-js";
import { Panel } from "../../parts/Panel";
import { Stage } from "../../parts/Stage";
export default function Desk(props: {
  canvasName: string;
  cells: readonly { id: string; x: number; y: number }[];
  side: View;
  onReady?: (name: string) => void;
}) {
  return (
    <div class="grid h-screen grid-cols-[1fr_22rem]">
      <Stage label={props.canvasName} cells={props.cells} onReady={props.onReady} />
      <Panel>{props.side}</Panel>
    </div>
  );
}
