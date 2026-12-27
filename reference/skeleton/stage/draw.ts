import { CELL, type Cam, type Cell } from "./plan";
const CODE = `struct U{cam:vec4f,view:vec4f}
@group(0) @binding(0) var<uniform> u:U;
struct V{@builtin(position) p:vec4f}
@vertex fn vs(@builtin(vertex_index) i:u32,@location(0) c:vec2f)->V{let q=vec2f(f32(i&1u),f32(i>>1u));let s=(c+q*vec2f(1200.,800.))*u.cam.z+u.cam.xy;var o:V;o.p=vec4f(s/u.view.xy*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.);return o;}
@fragment fn fs()->@location(0) vec4f{return vec4f(.91,.925,.898,1.);}`;
export type Painter = { name: "webgpu" | "canvas2d"; draw: (cells: readonly Cell[], cam: Cam) => void };
async function gpu(cv: HTMLCanvasElement): Promise<Painter | null> {
  const adapter = await navigator.gpu?.requestAdapter();
  const ctx = adapter && cv.getContext("webgpu");
  if (!adapter || !ctx) return null;
  const d = await adapter.requestDevice(),
    format = navigator.gpu.getPreferredCanvasFormat();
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
  return {
    name: "webgpu",
    draw(cells, cam) {
      const at = d.createBuffer({ size: Math.max(8, cells.length * 8), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
      d.queue.writeBuffer(at, 0, new Float32Array(cells.flatMap((c) => [c.x, c.y])));
      d.queue.writeBuffer(uni, 0, new Float32Array([cam.x, cam.y, cam.z, 0, cv.width, cv.height, 0, 0]));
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
function flat(cv: HTMLCanvasElement): Painter {
  const g = cv.getContext("2d");
  if (!g) throw new Error("描けない");
  return {
    name: "canvas2d",
    draw(cells, cam) {
      g.fillStyle = "#333338";
      g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = "#e8ece5";
      for (const c of cells) g.fillRect(c.x * cam.z + cam.x, c.y * cam.z + cam.y, CELL.w * cam.z, CELL.h * cam.z);
    },
  };
}
export const makePainter = async (cv: HTMLCanvasElement): Promise<Painter> => (await gpu(cv)) ?? flat(cv);
