/** 映したアプリの1画面を入れる枠。<iframe> を書いてよいのは、このファイルだけ（checks/ui-rules.mjs）。
 * - 枠の中のリンクで、キャンバスが別のページに替わらないようにする（sandbox に、上の窓を動かす許しを入れない。15番）
 * - 枠は指やホイールを受け取らない。受け取ると、枠の上ではキャンバスを動かせなくなる（枠の中を触る形は、あとで足す） */
export function Frame(props: { src: string; title: string; x: number; y: number; z: number; w: number; h: number; ref?: (el: HTMLIFrameElement) => void }) {
  return (
    <iframe
      ref={props.ref}
      src={props.src}
      title={props.title}
      sandbox="allow-scripts allow-same-origin allow-forms"
      class="pointer-events-none absolute top-0 left-0 h-(--h) w-(--w) origin-top-left translate-x-(--x) translate-y-(--y) scale-(--z) border-0"
      style={{ "--x": `${props.x}px`, "--y": `${props.y}px`, "--z": `${props.z}`, "--w": `${props.w}px`, "--h": `${props.h}px` }}
    />
  );
}
