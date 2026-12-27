import { CELL, type Cam, type Cell } from "./plan";
const CODE = `struct U{cam:vec4f,view:vec4f}
@group(0) @binding(0) var<uniform> u:U;
struct V{@builtin(position) p:vec4f}
@vertex fn vs(@builtin(vertex_index) i:u32,@location(0) c:vec2f)->V{let q=vec2f(f32(i&1u),f32(i>>1u));let s=(c+q*vec2f(${CELL.w}.,${CELL.h}.))*u.cam.z+u.cam.xy;var o:V;o.p=vec4f(s/u.view.xy*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.);return o;}
@fragment fn fs()->@location(0) vec4f{return vec4f(.91,.925,.898,1.);}`;
/** canvas は、いま絵が出ている物。WebGPUを試した canvas ではWebGLを始められないので、作り直すことがある */
export type Painter = {
  name: "webgpu" | "webgl";
  canvas: HTMLCanvasElement;
  draw: (cells: readonly Cell[], cam: Cam) => void;
  /** 絵の画素の数を、今の見た目の大きさに合わせる（Retinaでは見た目の2倍の画素。ぼやけないように）。返すのは、見た目の大きさ */
  resize: () => { w: number; h: number };
};
/** 描けなかったとき。why は理由で、記録に残す */
export type NoPainter = { name: "none"; why: string };
/** カメラと画面の位置は、見た目の大きさ（CSSの px）で数える。絵の画素は、その devicePixelRatio 倍 */
const resizeOf = (cv: HTMLCanvasElement) => () => {
  const w = cv.clientWidth,
    h = cv.clientHeight,
    dense = globalThis.devicePixelRatio || 1;
  cv.width = Math.max(1, Math.round(w * dense));
  cv.height = Math.max(1, Math.round(h * dense));
  return { w, h };
};
const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));
async function gpu(cv: HTMLCanvasElement): Promise<Painter | null> {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) return null;
  const d = await adapter.requestDevice(),
    format = navigator.gpu.getPreferredCanvasFormat();
  const ctx = cv.getContext("webgpu");
  if (!ctx) return null;
  ctx.configure({ device: d, format, alphaMode: "opaque" });
  const module = d.createShaderModule({ code: CODE });
  const pipe = d.createRenderPipeline({
    layout: "auto",
    vertex: { module, buffers: [{ arrayStride: 8, stepMode: "instance", attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }] }] },
    fragment: { module, targets: [{ format }] },
    primitive: { topology: "triangle-strip" },
  });
  const uni = d.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const group = d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uni } }] });
  // 画面の位置を入れる場所は、1つを使い回す。足りなくなったときだけ、古い物を捨てて大きく作り直す（描くたびに作ると、たまり続ける）
  let at: GPUBuffer | null = null;
  const room = (bytes: number): GPUBuffer => {
    if (at && at.size >= bytes) return at;
    at?.destroy();
    at = d.createBuffer({ size: Math.max(64, bytes * 2), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    return at;
  };
  return {
    name: "webgpu",
    canvas: cv,
    resize: resizeOf(cv),
    draw(cells, cam) {
      const at = room(cells.length * 8);
      d.queue.writeBuffer(at, 0, new Float32Array(cells.flatMap((c) => [c.x, c.y])));
      d.queue.writeBuffer(uni, 0, new Float32Array([cam.x, cam.y, cam.z, 0, cv.clientWidth, cv.clientHeight, 0, 0]));
      const e = d.createCommandEncoder(),
        p = e.beginRenderPass({
          colorAttachments: [{ view: ctx.getCurrentTexture().createView(), clearValue: [0.2, 0.2, 0.22, 1], loadOp: "clear", storeOp: "store" }],
        });
      p.setPipeline(pipe);
      p.setBindGroup(0, group);
      p.setVertexBuffer(0, at);
      p.draw(4, cells.length);
      p.end();
      d.queue.submit([e.finish()]);
    },
  };
}
const GL_VS = `#version 300 es
layout(location=0) in vec2 c;uniform vec3 cam;uniform vec2 view;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 s=(c+q*vec2(${CELL.w}.,${CELL.h}.))*cam.z+cam.xy;gl_Position=vec4(s/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const GL_FS = `#version 300 es
precision highp float;out vec4 o;
void main(){o=vec4(.91,.925,.898,1.);}`;
function gl(cv: HTMLCanvasElement): Painter | null {
  const g = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!g) return null;
  const shader = (type: number, code: string) => {
    const s = g.createShader(type);
    if (!s) throw new Error("WebGLの準備に失敗");
    g.shaderSource(s, code);
    g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) ?? "WebGLの準備に失敗");
    return s;
  };
  const p = g.createProgram();
  g.attachShader(p, shader(g.VERTEX_SHADER, GL_VS));
  g.attachShader(p, shader(g.FRAGMENT_SHADER, GL_FS));
  g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) ?? "WebGLの準備に失敗");
  g.useProgram(p);
  const cam3 = g.getUniformLocation(p, "cam"),
    view = g.getUniformLocation(p, "view");
  g.bindVertexArray(g.createVertexArray());
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  g.vertexAttribDivisor(0, 1);
  return {
    name: "webgl",
    canvas: cv,
    resize: resizeOf(cv),
    draw(cells, cam) {
      g.viewport(0, 0, cv.width, cv.height);
      g.clearColor(0.2, 0.2, 0.22, 1);
      g.clear(g.COLOR_BUFFER_BIT);
      g.uniform3f(cam3, cam.x, cam.y, cam.z);
      g.uniform2f(view, cv.clientWidth, cv.clientHeight);
      g.bufferData(g.ARRAY_BUFFER, new Float32Array(cells.flatMap((c) => [c.x, c.y])), g.DYNAMIC_DRAW);
      g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, cells.length);
    },
  };
}
/** WebGPUを先に試し、使えなければWebGL。どちらもだめなら理由を返す（描けないと画面に出すのは、呼ぶ側） */
export async function makePainter(cv: HTMLCanvasElement): Promise<Painter | NoPainter> {
  const why: string[] = [];
  try {
    const first = await gpu(cv);
    if (first) return first;
    why.push("WebGPUが使えない");
  } catch (e) {
    why.push(`WebGPU: ${reason(e)}`);
  }
  // WebGPUに一度さわった canvas かもしれないので、同じ見た目の新しい物に替えてから始める
  const next = cv.cloneNode(false) as HTMLCanvasElement;
  cv.replaceWith(next);
  try {
    const second = gl(next);
    if (second) return second;
    why.push("WebGLが使えない");
  } catch (e) {
    why.push(`WebGL: ${reason(e)}`);
  }
  return { name: "none", why: why.join(" / ") };
}
