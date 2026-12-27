// 部品の名前で指す形: 行の先頭で始まる要素に「種類＋番号」の名札を付け、範囲はツールがコードの構造から求める
import ts from "typescript";
export function label(code){const f=ts.createSourceFile("x.tsx",code,99,true,ts.ScriptKind.TSX),L=code.split("\n"),els=new Map(),inEl=new Set();const ln=p=>f.getLineAndCharacterOfPosition(p).line+1;
 const walk=n=>{if(ts.isJsxElement(n)||ts.isJsxSelfClosingElement(n)){const s=n.getStart(f),a=ln(s),b=ln(n.end),o=ts.isJsxElement(n)?n.openingElement:n;const first=L[a-1].slice(0,f.getLineAndCharacterOfPosition(s).character).trim()==="",last=L[b-1].slice(f.getLineAndCharacterOfPosition(n.end).character).trim()==="";
   if(first&&last){const name=o.tagName.getText(f)+a;els.set(name,{a,b,oa:a,ob:ln(o.end),close:ts.isJsxElement(n)?ln(n.closingElement.getStart(f)):null});for(let i=a;i<=b;i++)inEl.add(i)}}ts.forEachChild(n,walk)};walk(f);
 const by=new Map([...els].map(([k,e])=>[e.a,k]));const view=L.map((l,i)=>`${by.get(i+1)??(inEl.has(i+1)?"":i+1)}|${l}`).join("\n");return{els,view}}
export function parseEl(t){const out=[];let file,m;const L=t.split("\n");const block=i=>{const e=L.findIndex((x,k)=>k>i&&x.trim()==="END");if(e<0)throw Error("ENDがない");return e};
 for(let i=0;i<L.length;i++){const l=L[i].trimEnd();if(!l.trim())continue;
  if(m=l.match(/^FILE\s+(\S+)/)){file=m[1];continue}
  if(m=l.match(/^SET (\S+) `(.*?)` => `(.*)`$/)){out.push({file,op:"SET",at:m[1],old:m[2],neu:m[3]});continue}
  if(m=l.match(/^(CUT|UNWRAP) (\S+)$/)){out.push({file,op:m[1],at:m[2]});continue}
  if(m=l.match(/^PUT (\S+)$/)){const e=block(i);out.push({file,op:"PUT",at:m[1],lines:L.slice(i+1,e)});i=e;continue}
  if(m=l.match(/^ADD (BEFORE|AFTER|FIRST|LAST) (\S+)$/)){const e=block(i);out.push({file,op:"ADD",where:m[1],at:m[2],lines:L.slice(i+1,e)});i=e;continue}
  if(m=l.match(/^MOVE (\S+) (BEFORE|AFTER|FIRST|LAST) (\S+)$/)){out.push({file,op:"MOVE",at:m[1],where:m[2],to:m[3]});continue}
  if(m=l.match(/^WRAP (\S+?)(?: TO (\S+))? IN `(<[^`]*>)`$/)){out.push({file,op:"WRAP",at:m[1],last:m[2]??m[1],tag:m[3]});continue}
  throw Error("読めない行: "+l.slice(0,80))}return out}
/** 元の版の名札だけを使って、全部をまとめて当てる */
export function applyEl(t,files){const ops=typeof t==="string"?parseEl(t):t,n={...files};for(const f of new Set(ops.map(o=>o.file))){if(files[f]===undefined)throw Error("ファイルがない: "+f);const code=files[f],L=code.split("\n"),{els}=/tsx$/.test(f)?label(code):{els:new Map()};
 const inside=new Set();for(const e of els.values())for(let i=e.a;i<=e.b;i++)inside.add(i);
 const get=k=>{const e=els.get(k);if(e)return e;if(/^\d+$/.test(k)&&+k>=1&&+k<=L.length&&!inside.has(+k))return{a:+k,b:+k,oa:+k,ob:+k,close:null};throw Error("その名札はない: "+k)};
 const text=[null,...L],before={},after={},dead=new Set(),moved=[];const push=(m,k,x,front)=>{m[k]??=[];front?m[k].unshift(...x):m[k].push(...x)};
 const spot=(w,k)=>{const e=get(k);if(w==="BEFORE")return[before,e.a];if(w==="AFTER")return[after,e.b];if(e.close==null||e.close===e.oa)throw Error("中に入れられない: "+k);return w==="FIRST"?[after,e.ob]:[before,e.close]};
 for(const o of ops.filter(o=>o.file===f&&o.op==="SET")){const e=get(o.at);const hits=[];for(let i=e.oa;i<=e.ob;i++)if(text[i].includes(o.old))hits.push(i);if(!o.old||hits.length!==1||text[hits[0]].split(o.old).length!==2)throw Error(`${o.at} の中で一致が1つではない: ${o.old}`);text[hits[0]]=text[hits[0]].replace(o.old,()=>o.neu)}
 // 消す・書き換える要素の中を、別の命令が触っていたら、ぶつかったと知らせる
 for(const o of ops.filter(o=>o.file===f&&/CUT|PUT/.test(o.op))){const e=get(o.at);for(const q of ops)if(q!==o&&q.file===f)for(const k of [q.at,q.last,q.to])if(k){const x=get(k);if(x.a>=e.a&&x.b<=e.b&&!(q.op==="ADD"&&x.a===e.a&&x.b===e.b))throw Error(`ぶつかる: ${o.at} と ${k}`)}}
 for(const o of ops.filter(o=>o.file===f)){if(o.op==="SET")continue;
  if(o.op==="CUT"||o.op==="PUT"){const e=get(o.at);for(let i=e.a;i<=e.b;i++)dead.add(i);if(o.op==="PUT")push(before,e.a,o.lines)}
  if(o.op==="UNWRAP"){const e=get(o.at);if(e.close==null)throw Error("外せない: "+o.at);for(let i=e.oa;i<=e.ob;i++)dead.add(i);for(let i=e.close;i<=e.b;i++)dead.add(i)}
  if(o.op==="ADD"){const[m,k]=spot(o.where,o.at);push(m,k,o.lines)}
  if(o.op==="WRAP"){const a=get(o.at),b=get(o.last);if(b.b<a.a)throw Error("順番が逆");push(before,a.a,[o.tag]);push(after,b.b,[`</${o.tag.match(/^<([\w.]*)/)[1]}>`])}
  if(o.op==="MOVE"){const e=get(o.at);const[m,k]=spot(o.where,o.to);if(k>e.a&&k<e.b)throw Error("自分の中へは動かせない");moved.push({e,m,k})}}
 for(const{e,m,k}of moved){push(m,k,[{e}])}
 const out=[];const emit=(a,b,skip)=>{for(let i=a;i<=b;i++){const mv=moved.find(x=>x!==skip&&x.e.a===i&&x.e.b<=b&&!(skip&&x.e===skip.e));if(!(skip&&i===a))w(before[i]);if(mv){i=mv.e.b;w(after[i]);continue}if(!dead.has(i))out.push(text[i]);if(!(skip&&i===b))w(after[i])}};
 const w=x=>{for(const l of x??[])typeof l==="string"?out.push(l):emit(l.e.a,l.e.b,{e:l.e})};emit(1,L.length);n[f]=out.join("\n")}return n}
