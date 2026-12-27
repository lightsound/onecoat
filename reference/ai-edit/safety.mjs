import fs from "node:fs";import {execFileSync} from "node:child_process";import prettier from "prettier";import {encode} from "gpt-tokenizer";
import * as A from "./apply.mjs";import {files,checks,parseErr} from "./grade.mjs";import {P} from "./mk.mjs";
const S=P.scr,fmt=s=>prettier.format(s,{parser:"typescript",printWidth:160});
const get=o=>{const x=fs.readFileSync("out/"+o+".md","utf8").split(/^## (\d+)\s*$/m),r=[];for(let i=1;i<x.length;i+=2)r[x[i]-1]=x[i+1].trim();return r};
const ln1=get("ln-1").map(A.parseLn),ln2=get("ln-2").map(A.parseLn);
// 1. 行番号をわざと1つずらす。何で気づけるか
const tally={};const L=files[S].split("\n");
const opens=l=>/^\s*<[A-Za-z>]/.test(l??"")&&!/\/>\s*$|<\/\w+>\s*$/.test(l),bal=(ops)=>ops.every(o=>{if(!/^(CUT|MOVE|PUT)$/.test(o.op))return true;const src=files[o.file].split("\n").slice(o.a-1,o.b).join("\n");if(!/tsx$/.test(o.file))return true;let d=0;for(const m of src.matchAll(/<(\/)?([A-Za-z][\w.]*)?(?:\s(?:[^<>"{]|"[^"]*"|\{(?:[^{}]|\{[^{}]*\})*\})*)?(\/)?>/g)){if(m[3])continue;d+=m[1]?-1:1;if(d<0)return false}return d===0});
for(const [run,all] of [[1,ln1],[2,ln2]])for(let k=0;k<12;k++)for(let c=0;c<all[k].length;c++)for(const [n,da,db,dt] of [["始",1,0,0],["始",-1,0,0],["終",0,1,0],["終",0,-1,0],["全体",1,1,0],["全体",-1,-1,0],["行き先",0,0,1],["行き先",0,0,-1]]){
 const o=all[k][c];if(n==="行き先"&&o.op!=="MOVE")continue;if((n==="始"||n==="終")&&!/^(CUT|MOVE|PUT)$/.test(o.op))continue;const bad={...o,a:o.a+da,b:o.b+db,...(o.to!=null?{to:o.to+dt}:{})};if(bad.a>bad.b)continue;
 const ops=all[k].map((x,i)=>i===c?bad:x);let how;try{const r=A.applyOps(ops,files);if(parseErr(r))how="構文で気づく";else{const good=A.applyOps(all[k],files);const f=o.file;const eq=/tsx$/.test(f)?(await fmt(r[f]))===(await fmt(good[f])):r[f]===good[f];how=eq?"結果は同じ":bal(ops)?"気づけない":"範囲の釣り合いで気づく"}}catch(e){how="当てる時に気づく"}
 (tally[o.op]??={})[how]=(tally[o.op][how]??0)+1;if(how==="気づけない")(tally.例??=[]).push(`run${run} 依頼${k+1} ${o.op} ${o.a}${n}${da||db||dt}: ${(L[bad.a-1]??"").trim().slice(0,50)}`)}
const ex=tally.例;delete tally.例;console.log("番号のずれ",JSON.stringify(tally,null,0));console.log([...new Set(ex)].slice(0,40).join("\n"));
// 2. 2件を同時に頼んだとき
const sr=get("sr-1");const res={};const inc=(a,b)=>((res[a]??={})[b]=(res[a][b]??0)+1);
const base=files[S];const ok=async(n,i,j)=>{const e=parseErr(n);if(e)return "構文が壊れる";const s=await fmt(n[S]);return checks[i](s,n)&&checks[j](s,n)?"両方入る":"片方が消える"};
for(let i=0;i<12;i++)for(let j=0;j<12;j++){if(i===j||i===3||j===3)continue;
 try{inc("番号の命令を元の版にまとめて当てる",await ok(A.applyOps([...ln1[i],...ln1[j]],files),i,j))}catch(e){inc("番号の命令を元の版にまとめて当てる","ぶつかったと分かる")}
 try{inc("文字を探して順に当てる",await ok(A.applySr(sr[j],A.applySr(sr[i],files)),i,j))}catch(e){inc("文字を探して順に当てる","ぶつかったと分かる")}
 try{const f1={...files,[S]:await fmt(A.applySr(sr[i],files)[S])};inc("文字を探す（1件目のあと整形）",await ok(A.applySr(sr[j],f1),i,j))}catch(e){inc("文字を探す（1件目のあと整形）","ぶつかったと分かる")}
}
console.log(res);
// 3. 同じ中身をほかの形で書いたときの量
const tok=s=>encode(s).length;const size={};for(const [n,all] of [["ln1",ln1]]){let json=0,cmd=0,whole=0;all.forEach((ops,k)=>{json+=tok(JSON.stringify({edits:ops.map(o=>({file:o.file,op:o.op,from:o.a,to:o.b,...(o.op==="SET"?{old:o.old,new:o.neu}:{}),...(o.lines?{text:o.lines.join("\n")}:{}),...(o.to!=null?{after:o.to}:{})}))}));cmd+=tok(get("ln-1")[k]);const r=A.applyOps(ops,files);for(const f in r)if(r[f]!==files[f])whole+=tok(r[f])});console.log("12件の合計: 番号",cmd,"/ 同じ命令をJSON",json,"/ 全文",whole,"/ 置き換え",sr.reduce((a,b)=>a+tok(b),0),"/ パッチ",get("v4a-1").reduce((a,b)=>a+tok(b),0))}
