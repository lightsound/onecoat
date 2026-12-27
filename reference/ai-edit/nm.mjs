// 全部の行に名札: 要素は「種類＋番号」、ほかの行は「最初の言葉＋番号」。前後3行に同じ言葉があれば区別の1文字を足す
import {label as base} from "./el.mjs";
export function label(code,tsx=true){const L=code.split("\n"),{els:E}=tsx?base(code):{els:new Map()};const start=new Map([...E].map(([k,e])=>[e.a,[k.replace(/\d+$/,""),e]])),els=new Map(),w=[],suf=[],names=[];
 L.forEach((l,i)=>{const s=start.get(i+1);const x=!l.trim()||(!s&&/^\s*<\//.test(l))?null:s?s[0]:l.match(/[-\w$]+/)?.[0]??"line";w[i]=x;if(x===null){names[i]="";return}const near=[1,2,3].filter(d=>w[i-d]===x).map(d=>suf[i-d]);suf[i]=near.length?["","a","b","c"].find(c=>!near.includes(c)):"";names[i]=x+(i+1)+suf[i];els.set(names[i],s?s[1]:{a:i+1,b:i+1,oa:i+1,ob:i+1,close:null,line:true})});
 return{els,view:L.map((l,i)=>`${names[i]}|${l}`).join("\n"),names}}
export function parseEl(t){const out=[];let file,m;const L=t.split("\n");const block=i=>{const e=L.findIndex((x,k)=>k>i&&x.trim()==="END");if(e<0)throw Error("ENDがない");return e};
 for(let i=0;i<L.length;i++){const l=L[i].trimEnd();if(!l.trim())continue;
  if(m=l.match(/^FILE\s+(\S+)/)){file=m[1];continue}
  if(m=l.match(/^SET (\S+) `(.*?)` => `(.*)`$/)){out.push({file,op:"SET",at:m[1],old:m[2],neu:m[3]});continue}
  if(m=l.match(/^(CUT|UNWRAP) (\S+)(?: TO (\S+))?$/)){out.push({file,op:m[1],at:m[2],...(m[3]?{last:m[3]}:{})});continue}
  if(m=l.match(/^PUT (\S+)(?: TO (\S+))?$/)){const e=block(i);out.push({file,op:"PUT",at:m[1],...(m[2]?{last:m[2]}:{}),lines:L.slice(i+1,e)});i=e;continue}
  if(m=l.match(/^ADD (BEFORE|AFTER|FIRST|LAST) (\S+)$/)){const e=block(i);out.push({file,op:"ADD",where:m[1],at:m[2],lines:L.slice(i+1,e)});i=e;continue}
  if(m=l.match(/^MOVE (\S+)(?: TO (\S+))? (BEFORE|AFTER|FIRST|LAST) (\S+)$/)){out.push({file,op:"MOVE",at:m[1],...(m[2]?{last:m[2]}:{}),where:m[3],to:m[4]});continue}
  if(m=l.match(/^WRAP (\S+?)(?: TO (\S+))? IN `(<[^`]*>)`$/)){out.push({file,op:"WRAP",at:m[1],last:m[2]??m[1],tag:m[3]});continue}
  throw Error("読めない行: "+l.slice(0,80))}return out}
/** 元の版の名札だけを使って、全部をまとめて当てる */
export function applyEl(t,files){const ops=typeof t==="string"?parseEl(t):t,n={...files};for(const f of new Set(ops.map(o=>o.file))){if(files[f]===undefined)throw Error("ファイルがない: "+f);const code=files[f],L=code.split("\n"),{els}=label(code,/tsx$/.test(f));
 const get=(k,z)=>{const e=els.get(k);if(!e)throw Error("その名札はない: "+k);if(!z||z===k)return e;const y=els.get(z);if(!y)throw Error("その名札はない: "+z);if(y.b<e.a)throw Error("順番が逆");return{a:e.a,b:y.b,oa:e.oa,ob:e.ob,close:null}};
 const text=[null,...L],before={},after={},dead=new Set(),moved=[];const push=(m,k,x,front)=>{m[k]??=[];front?m[k].unshift(...x):m[k].push(...x)};
 const spot=(w,k)=>{const e=get(k);if(w==="BEFORE")return[before,e.a];if(w==="AFTER")return[after,e.b];if(e.close==null||e.close===e.oa)throw Error("中に入れられない: "+k);return w==="FIRST"?[after,e.ob]:[before,e.close]};
 for(const o of ops.filter(o=>o.file===f&&o.op==="SET")){const e=get(o.at);const hits=[];for(let i=e.oa;i<=e.ob;i++)if(text[i].includes(o.old))hits.push(i);if(!o.old||hits.length!==1||text[hits[0]].split(o.old).length!==2)throw Error(`${o.at} の中で一致が1つではない: ${o.old}`);text[hits[0]]=text[hits[0]].replace(o.old,()=>o.neu)}
 // 消す・書き換える要素の中を、別の命令が触っていたら、ぶつかったと知らせる
 for(const o of ops.filter(o=>o.file===f&&/CUT|PUT/.test(o.op))){const e=get(o.at,o.last);for(const q of ops)if(q!==o&&q.file===f)for(const k of [q.at,q.last,q.to])if(k){const x=get(k);if(x.a>=e.a&&x.b<=e.b&&!(q.op==="ADD"&&x.a===e.a&&x.b===e.b))throw Error(`ぶつかる: ${o.at} と ${k}`)}}
 for(const o of ops.filter(o=>o.file===f)){if(o.op==="SET")continue;
  if(o.op==="CUT"||o.op==="PUT"){const e=get(o.at,o.last);for(let i=e.a;i<=e.b;i++)dead.add(i);if(o.op==="PUT")push(before,e.a,o.lines)}
  if(o.op==="UNWRAP"){const e=get(o.at);if(e.close==null)throw Error("外せない: "+o.at);for(let i=e.oa;i<=e.ob;i++)dead.add(i);for(let i=e.close;i<=e.b;i++)dead.add(i)}
  if(o.op==="ADD"){const[m,k]=spot(o.where,o.at);push(m,k,o.lines)}
  if(o.op==="WRAP"){const a=get(o.at),b=get(o.last);if(b.b<a.a)throw Error("順番が逆");push(before,a.a,[o.tag]);push(after,b.b,[`</${o.tag.match(/^<([\w.]*)/)[1]}>`])}
  if(o.op==="MOVE"){const e=get(o.at,o.last);const[m,k]=spot(o.where,o.to);if(k>e.a&&k<e.b)throw Error("自分の中へは動かせない");moved.push({e,m,k})}}
 for(const{e,m,k}of moved){push(m,k,[{e}])}
 const out=[];const emit=(a,b,skip)=>{for(let i=a;i<=b;i++){const mv=moved.find(x=>x!==skip&&x.e.a===i&&x.e.b<=b&&!(skip&&x.e===skip.e));if(!(skip&&i===a))w(before[i]);if(mv){i=mv.e.b;w(after[i]);continue}if(!dead.has(i))out.push(text[i]);if(!(skip&&i===b))w(after[i])}};
 const w=x=>{for(const l of x??[])typeof l==="string"?out.push(l):emit(l.e.a,l.e.b,{e:l.e})};emit(1,L.length);n[f]=out.join("\n")}return n}
