// 2件同時・1件目だけ取り消し（おすすめの形）と、量のまとめ
import fs from "node:fs";import prettier from "prettier";import {encode} from "gpt-tokenizer";import {files,checks,parseErr} from "./grade.mjs";import {P} from "./mk.mjs";import {parseCk,check} from "./ck.mjs";import {applyOps} from "./apply.mjs";
const S=P.scr,x=fs.readFileSync("out/ck-1.md","utf8").split(/^## (\d+)\s*$/m),all=[];for(let i=1;i<x.length;i+=2)all.push(check(parseCk(x[i+1]),files));
const r={};for(let i=0;i<12;i++)for(let j=i+1;j<12;j++){if(i===3||j===3)continue;let h;try{const n=applyOps([...all[i],...all[j]],files);if(parseErr(n))h="構文が壊れる";else{const s=await prettier.format(n[S],{parser:"typescript",printWidth:160});h=checks[i](s,n)&&checks[j](s,n)?"両方入る":"片方が効かない"}}catch{h="ぶつかったと分かる"}(r[h]??=[]).push(`${i+1}と${j+1}`)}
for(const k in r)console.log(k,r[k].length,k==="両方入る"?"":r[k].join(" "));
const t=s=>encode(s).length,p=fs.readFileSync("prompts/long.md","utf8"),a=p.slice(p.indexOf("--- ui/parts/account.tsx"),p.indexOf("Requests (the user pointed"));const L=fs.readFileSync("long-src.tsx","utf8").trimEnd();
console.log("569行のファイルを渡す量: そのまま",t(L),"番号つき全部",t(L.split("\n").map((l,i)=>`${i+1}|${l}`).join("\n")),"指した部品だけ開く",t(a));
