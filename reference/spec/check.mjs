// 仕様の文、テスト、画面がそろっているかを調べる。 node check.mjs <リポジトリ> [直す前のリポジトリ]
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
const here=path.dirname(new URL(import.meta.url).pathname), dir=path.resolve(process.argv[2]), old=process.argv[3]&&path.resolve(process.argv[3]);
export const read=(d)=>{ const S=[], P=path.join(d,"app/pages"); for (const f of fs.readdirSync(P).filter(f=>f.endsWith(".md"))) { let h=""; fs.readFileSync(path.join(P,f),"utf8").split("\n").forEach((l,i)=>{ if (l.startsWith("# ")) h=l.slice(2).trim(); else if (l.startsWith("- ")) { const eye=/（目で確認）$/.test(l); S.push({at:`pages/${f}:${i+1}`,h,s:l.slice(2).trim(),key:`${h}: ${l.slice(2).trim()}`,eye}); } }); } return S; };
const run=(d)=>{ execFileSync("node",[path.join(here,"trace.mjs"),d],{encoding:"utf8"}); return JSON.parse(fs.readFileSync(path.join(d,".trace.json"),"utf8")).res; };
const S=read(dir), R=run(dir), keys=new Set(S.map(x=>x.key)), quoted=new Set(R.flatMap(t=>t.say)), out=[]; const pairs=(x)=>new Set([...x].slice(0,-1).map((c,i)=>c+[...x][i+1])), like=(a,b)=>{ const x=pairs(a),y=pairs(b); let n=0; for (const c of x) if (y.has(c)) n++; return 2*n/(x.size+y.size); };
const lost=[...quoted].filter(k=>!keys.has(k)), fresh=S.filter(x=>!x.eye&&!quoted.has(x.key)).map(x=>x.key);
for (const k of lost) { const b=fresh.map(f=>[like(k,f),f]).sort((a,b)=>b[0]-a[0])[0]; if (b&&b[0]>.5) out.push(`文が変わったのに、テストは前の文のまま\n     前: ${k}\n     今: ${b[1]}`); else out.push(`もう無い文のテストが残っている: ${k}`); }
for (const f of fresh) if (!out.some(o=>o.includes("今: "+f))) out.push(`まだ確かめていない文: ${f}`);
for (const t of R) if (t.error) out.push(`動きが文と違う: ${t.say.join(" / ")}\n     ${t.error.slice(0,140)}`);
const screens=new Set(R.flatMap(t=>t.seen)); for (const h of new Set(S.map(x=>x.h))) if (h!=="全部の画面"&&!screens.has(h)) out.push(`この名前の画面が見つからない: ${h}`); for (const h of screens) if (h&&!S.some(x=>x.h===h)) out.push(`文が1つもない画面: ${h}`);
const hit=new Set(R.flatMap(t=>t.hit)); for (const b of new Set(R.flatMap(t=>t.btn))) if (!hit.has(b)&&!/ミナモ|修理の一覧へ/.test(b)) out.push(`どの文のテストも触れていないボタン: ${b}`);
if (old) { // 変えた文のテストは、直す前のコードでは落ちるはず
  const was=new Set(read(old).map(x=>x.key)), changed=S.filter(x=>!x.eye&&!was.has(x.key)).map(x=>x.key); if (changed.length) { const tmp=dir+".old"; fs.rmSync(tmp,{recursive:true,force:true}); fs.cpSync(old,tmp,{recursive:true,verbatimSymlinks:true}); fs.copyFileSync(path.join(dir,"app/tests.ts"),path.join(tmp,"app/tests.ts")); const O=run(tmp); for (const k of changed) { const ts=O.filter(t=>t.say.includes(k)); if (ts.length&&!ts.some(t=>t.error)) out.push(`文を変えたが、直す前のコードでもテストが通る（言い回しだけの変更か、テストが新しい文を確かめていない）: ${k}`); } fs.rmSync(tmp,{recursive:true,force:true}); } }
console.log(out.length?out.map(x=>"・"+x).join("\n"):"そろっています"); process.exit(0);
