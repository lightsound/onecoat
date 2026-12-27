// 画像の取り寄せ。画面とは別の担当（worker）で行う。GPUがBC1を扱えないときだけ、ここで元の画素に戻す
const SMALL=[[240,160],[120,80],[60,40],[30,20]],B=n=>Math.ceil(n/4);
function unpack(s,w,h){const o=new Uint8Array(w*h*4),c=new Uint8Array(12);let p=0;
  for(let by=0;by<B(h);by++)for(let bx=0;bx<B(w);bx++,p+=8){const a=s[p]|s[p+1]<<8,b=s[p+2]|s[p+3]<<8;
    [a,b].forEach((v,k)=>{c[k*3]=(v>>11)*255/31;c[k*3+1]=(v>>5&63)*255/63;c[k*3+2]=(v&31)*255/31});
    for(let k=0;k<3;k++){c[6+k]=(c[k]*2+c[3+k])/3;c[9+k]=(c[k]+c[3+k]*2)/3}
    for(let y=0;y<4;y++)for(let x=0;x<4;x++){const X=bx*4+x,Y=by*4+y;if(X>=w||Y>=h)continue;const t=(s[p+4+y]>>x*2&3)*3,q=(Y*w+X)*4;o[q]=c[t];o[q+1]=c[t+1];o[q+2]=c[t+2];o[q+3]=255}}
  return o}
onmessage=async({data:{i,v,big,bc}})=>{try{
  const r=await fetch(`tex/${big?"b":"s"}/${i}/${v}`);if(!r.ok)throw new Error("画像がない "+i);const d=new Uint8Array(await r.arrayBuffer());let at=0;
  const out=(big?[[720,480]]:SMALL).map(([w,h])=>{const n=B(w)*B(h)*8,s=d.slice(at,at+=n);return bc?s:unpack(s,w,h)});
  postMessage({i,v,big,out},out.map(a=>a.buffer));
}catch(e){postMessage({i,v,big,error:String(e)})}};
