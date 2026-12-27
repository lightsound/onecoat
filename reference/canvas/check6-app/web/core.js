// 遠くの画面の画像を、1枚のキャンバスにまとめてGPUで描く。画像は、圧縮した形（BC1）のままGPUに置く。
// 小さい画像（240×160と、その1/2・1/4・1/8）は全画面ぶん、大きい画像（720×480）は近くの48枚ぶんだけ置く。
const SLOTS=48,LEVELS=4,SMALL=[[240,160],[120,80],[60,40],[30,20]],blocks=n=>Math.ceil(n/4);

function backendGL(cv){
  const g=cv.getContext("webgl2",{alpha:false,antialias:false,depth:false,powerPreference:"high-performance"});if(!g)throw new Error("WebGL2が使えない");
  const s3=g.getExtension("WEBGL_compressed_texture_s3tc"),F=s3?.COMPRESSED_RGB_S3TC_DXT1_EXT;
  const api={name:"WebGL",bc:!!s3,lost:false,error:"",maxLayers:g.getParameter(g.MAX_ARRAY_TEXTURE_LAYERS)};cv.addEventListener("webglcontextlost",()=>api.lost=true);
  const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(o));return o};
  const p=g.createProgram();
  g.attachShader(p,sh(g.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 c;uniform vec3 cam;uniform vec2 view;out vec3 t;out float on;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 s=(c.xy+q*vec2(1200.,800.))*cam.z+cam.xy;t=vec3(q,abs(c.z)-1.);on=c.z;gl_Position=vec4(s/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`));
  g.attachShader(p,sh(g.FRAGMENT_SHADER,`#version 300 es
precision highp float;precision highp sampler2DArray;in vec3 t;in float on;uniform sampler2DArray tex;out vec4 o;
void main(){vec4 k=texture(tex,t);o=on>0.?vec4(k.rgb,1.):vec4(.91,.925,.898,1.);}`));
  g.linkProgram(p);g.useProgram(p);const uc=g.getUniformLocation(p,"cam"),uv=g.getUniformLocation(p,"view"),A=g.TEXTURE_2D_ARRAY;
  api.batch=(w,h,levels,count)=>{const tex=g.createTexture();g.bindTexture(A,tex);g.texStorage3D(A,levels,api.bc?F:g.RGBA8,w,h,count);
    g.texParameteri(A,g.TEXTURE_MIN_FILTER,levels>1?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);g.texParameteri(A,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(A,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    const vao=g.createVertexArray(),buf=g.createBuffer(),data=new Float32Array(count*3);g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,data,g.DYNAMIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,0,0);g.vertexAttribDivisor(0,1);return{tex,vao,buf,data,count,dirty:true}};
  api.put=(b,level,layer,w,h,px)=>{g.bindTexture(A,b.tex);if(api.bc)g.compressedTexSubImage3D(A,level,0,0,layer,w,h,1,F,px);else g.texSubImage3D(A,level,0,0,layer,w,h,1,g.RGBA,g.UNSIGNED_BYTE,px)};
  api.draw=(batches,cam,vw,vh,w,h,bg)=>{if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    g.viewport(0,0,w,h);g.clearColor(...bg,1);g.clear(g.COLOR_BUFFER_BIT);g.uniform3f(uc,cam.x,cam.y,cam.z);g.uniform2f(uv,vw,vh);
    for(const b of batches){g.bindVertexArray(b.vao);if(b.dirty){g.bindBuffer(g.ARRAY_BUFFER,b.buf);g.bufferSubData(g.ARRAY_BUFFER,0,b.data);b.dirty=false}g.bindTexture(A,b.tex);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,b.count)}
    const e=api.checked?0:g.getError();api.checked=true;if(e)api.error="WebGL "+e};
  return api}

async function backendGPU(cv){
  const gpu=navigator.gpu;if(!gpu)throw new Error("WebGPUが使えない");
  const ad=await gpu.requestAdapter({powerPreference:"high-performance"});if(!ad)throw new Error("WebGPUに使えるGPUがない");
  const bc=ad.features.has("texture-compression-bc"),d=await ad.requestDevice({requiredFeatures:bc?["texture-compression-bc"]:[],requiredLimits:{maxTextureArrayLayers:Math.min(ad.limits.maxTextureArrayLayers,1024)}});
  const api={name:"WebGPU",bc,lost:false,error:"",maxLayers:d.limits.maxTextureArrayLayers};d.lost.then(()=>api.lost=true);d.onuncapturederror=e=>api.error||="WebGPU: "+String(e.error.message).slice(0,200);
  const format=gpu.getPreferredCanvasFormat(),ctx=cv.getContext("webgpu");if(!ctx)throw new Error("WebGPUで画面に描けない");ctx.configure({device:d,format,alphaMode:"opaque"});
  const m=d.createShaderModule({code:`
struct U{cam:vec4f,view:vec4f}
@group(0) @binding(0) var<uniform> u:U;
@group(0) @binding(1) var sam:sampler;
@group(0) @binding(2) var tex:texture_2d_array<f32>;
struct V{@builtin(position) p:vec4f,@location(0) uv:vec2f,@location(1) @interpolate(flat) layer:i32,@location(2) @interpolate(flat) on:f32}
@vertex fn vs(@builtin(vertex_index) i:u32,@location(0) c:vec3f)->V{let q=vec2f(f32(i&1u),f32(i>>1u));let s=(c.xy+q*vec2f(1200.,800.))*u.cam.z+u.cam.xy;var o:V;o.p=vec4f(s/u.view.xy*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.);o.uv=q;o.layer=max(i32(abs(c.z)+.5)-1,0);o.on=c.z;return o;}
@fragment fn fs(v:V)->@location(0) vec4f{let k=textureSample(tex,sam,v.uv,v.layer);return select(vec4f(.91,.925,.898,1.),vec4f(k.rgb,1.),v.on>0.);}`});
  const pipe=await d.createRenderPipelineAsync({layout:"auto",vertex:{module:m,entryPoint:"vs",buffers:[{arrayStride:12,stepMode:"instance",attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]}]},fragment:{module:m,entryPoint:"fs",targets:[{format}]},primitive:{topology:"triangle-strip"}});
  const U=GPUBufferUsage,T=GPUTextureUsage,uni=d.createBuffer({size:32,usage:U.UNIFORM|U.COPY_DST}),sam=d.createSampler({magFilter:"linear",minFilter:"linear",mipmapFilter:"linear"}),q=d.queue;
  api.batch=(w,h,levels,count)=>{const tex=d.createTexture({size:[w,h,count],mipLevelCount:levels,format:bc?"bc1-rgba-unorm":"rgba8unorm",usage:T.TEXTURE_BINDING|T.COPY_DST}),data=new Float32Array(count*3),buf=d.createBuffer({size:data.byteLength,usage:U.VERTEX|U.COPY_DST});
    const group=d.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:uni}},{binding:1,resource:sam},{binding:2,resource:tex.createView({dimension:"2d-array"})}]});return{tex,buf,group,data,count,dirty:true}};
  // 圧縮した画像は4×4画素が単位なので、端数は切り上げて渡す
  api.put=(b,level,layer,w,h,px)=>{const to={texture:b.tex,mipLevel:level,origin:[0,0,layer]};if(bc)q.writeTexture(to,px,{bytesPerRow:blocks(w)*8,rowsPerImage:blocks(h)},[blocks(w)*4,blocks(h)*4,1]);else q.writeTexture(to,px,{bytesPerRow:w*4,rowsPerImage:h},[w,h,1])};
  api.draw=(batches,cam,vw,vh,w,h,bg)=>{if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    q.writeBuffer(uni,0,new Float32Array([cam.x,cam.y,cam.z,0,vw,vh,0,0]));for(const b of batches)if(b.dirty){q.writeBuffer(b.buf,0,b.data);b.dirty=false}
    const e=d.createCommandEncoder(),p=e.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),clearValue:[...bg,1],loadOp:"clear",storeOp:"store"}]});p.setPipeline(pipe);
    for(const b of batches){p.setBindGroup(0,b.group);p.setVertexBuffer(0,b.buf);p.draw(4,b.count)}p.end();q.submit([e.finish()])};
  return api}

// WebGPUを先に試し、使えなければWebGLにする
async function makeBackend(view){
  const add=()=>{const c=document.createElement("canvas");c.style.cssText="position:absolute;inset:0;width:100%;height:100%";view.prepend(c);return c};
  let c=add();try{return await backendGPU(c)}catch(e){c.remove();const b=backendGL(add());b.why=String(e.message);return b}}

// cells: {x,y} の並び。版（v）は setVersions で渡し、変わったものだけ取り寄せ直す
function makeCore(be,cells){
  const n=cells.length,api={be,small:0,get error(){return be.error||err},get lost(){return be.lost}};let err="",dirty=true,last="";
  const PAGE=Math.min(be.maxLayers,1024),pages=[],gd=new Float32Array(n).fill(1e9),want=new Array(n).fill(""),have=new Array(n).fill(""),asked=new Array(n).fill("");
  for(let a=0;a<n;a+=PAGE){const m=Math.min(PAGE,n-a),b=be.batch(240,160,LEVELS,m);for(let i=0;i<m;i++)b.data.set([cells[a+i].x,cells[a+i].y,-(i+1)],i*3);pages.push(b)}
  const big=be.batch(720,480,1,SLOTS),slot=new Array(SLOTS).fill(-1),slotV=new Array(SLOTS).fill("");for(let i=0;i<SLOTS;i++)big.data[i*3]=1e9;
  const ready=[],wait=new Set(),queue=[],fresh=[];
  const loaders=[0,1].map(()=>{const w=new Worker("loader.js");w.n=0;w.onmessage=({data:m})=>{w.n--;if(m.big)wait.delete(m.i);if(m.error)err||=m.error;else ready.push(m);feed()};w.onerror=e=>err||="画像の準備に失敗: "+(e.message||"");return w});
  function feed(){for(const w of loaders)while(w.n<3){const c=queue.shift();if(c!==undefined){w.n++;w.postMessage({i:c,v:want[c],big:true,bc:be.bc})}else{const i=fresh.shift();if(i===undefined)break;w.n++;asked[i]=want[i];w.postMessage({i,v:want[i],big:false,bc:be.bc})}}}
  api.setVersions=vs=>{vs.forEach((v,i)=>{if(v&&v!==want[i]){want[i]=v;fresh.push(i)}});feed()};
  api.redraw=()=>{dirty=true};
  /** いま頼まれている版が、全部GPUに入ったか */
  api.settled=()=>{for(let i=0;i<n;i++)if(want[i]!==have[i])return false;return true};
  // 届いた画像をGPUへ。動かしている間は、前のコマが間に合ったときだけ少しずつ入れる
  api.upload=(still,gap)=>{if(!still&&gap>21)return;let room=still?24:6;
    while(room>0&&ready.length){const m=ready.shift();if(m.v!==want[m.i])continue;
      if(!m.big){const b=pages[Math.floor(m.i/PAGE)],k=m.i%PAGE;m.out.forEach((p,l)=>be.put(b,l,k,...SMALL[l],p));b.data[k*3+2]=k+1;b.dirty=dirty=true;if(!have[m.i])api.small++;have[m.i]=m.v;room--;continue}
      let k=slot.indexOf(m.i);if(k<0)k=slot.indexOf(-1);if(k<0){let far=-1;slot.forEach((o,q)=>{if(gd[o]>far){far=gd[o];k=q}});if(far<=gd[m.i])continue}
      be.put(big,0,k,720,480,m.out[0]);slot[k]=m.i;slotV[k]=m.v;big.data.set([cells[m.i].x,cells[m.i].y,k+1],k*3);big.dirty=dirty=true;room-=6}
    for(let k=0;k<SLOTS;k++)if(slot[k]>=0&&slotV[k]!==want[slot[k]]&&have[slot[k]]===want[slot[k]]){slot[k]=-1;big.data[k*3]=1e9;big.dirty=dirty=true}};
  // 近い順に、大きい画像を頼む
  api.want=near=>{for(const c of slot)if(c>=0)gd[c]=1e9;for(const c of queue)wait.delete(c);queue.length=0;
    for(const c of near.slice(0,SLOTS)){const i=c.i;gd[i]=c.d;const k=slot.indexOf(i);if(want[i]&&!(k>=0&&slotV[k]===want[i])&&!wait.has(i)&&!ready.some(m=>m.big&&m.i===i)&&wait.size<8){wait.add(i);queue.push(i)}}feed()};
  api.draw=(cam,sharp,vw,vh,w,h,dark)=>{const k=[cam.x,cam.y,cam.z,vw,vh,w,h,dark,sharp].join();if(!dirty&&k===last)return;last=k;dirty=false;
    be.draw(sharp?[...pages,big]:pages,cam,vw,vh,w,h,dark?[.09,.098,.11]:[.875,.882,.894])};
  return api}
