import http from "node:http"; import fs from "node:fs"; import {gunzipSync,zstdDecompressSync} from "node:zlib";
let n=0;
http.createServer((q,r)=>{const b=[];q.on("data",d=>b.push(d));q.on("end",()=>{let raw=Buffer.concat(b);const enc=q.headers["content-encoding"];try{if(enc==="gzip")raw=gunzipSync(raw);if(enc==="zstd")raw=zstdDecompressSync(raw)}catch{}
const s=raw.toString();const t=Date.now();fs.appendFileSync("log.txt",JSON.stringify({t,m:q.method,u:q.url,len:s.length})+"\n");
if(q.method==="POST"&&/messages(\?|$)/.test(q.url)){fs.writeFileSync(`c${n++}.json`,s);r.writeHead(200,{"content-type":"text/event-stream"});
const e=(o)=>r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
e({type:"message_start",message:{id:"m",type:"message",role:"assistant",model:"claude-opus-5-6",content:[],stop_reason:null,usage:{input_tokens:1,output_tokens:1}}});e({type:"content_block_start",index:0,content_block:{type:"text",text:""}});e({type:"content_block_delta",index:0,delta:{type:"text_delta",text:"ok"}});e({type:"content_block_stop",index:0});e({type:"message_delta",delta:{stop_reason:"end_turn"},usage:{output_tokens:1}});e({type:"message_stop"});return r.end()}
if(q.method==="POST"&&/responses/.test(q.url)){fs.writeFileSync(`x${n++}.json`,s);r.writeHead(200,{"content-type":"text/event-stream"});
const e=(o)=>r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);const it={type:"message",id:"i",role:"assistant",status:"completed",content:[{type:"output_text",text:"ok",annotations:[]}]};
e({type:"response.created",response:{id:"r"}});e({type:"response.output_item.added",output_index:0,item:{...it,content:[],status:"in_progress"}});e({type:"response.output_text.delta",item_id:"i",output_index:0,content_index:0,delta:"ok"});e({type:"response.output_item.done",output_index:0,item:it});e({type:"response.completed",response:{id:"r",output:[it],usage:{input_tokens:1,output_tokens:1,total_tokens:2}}});return r.end()}
r.writeHead(200,{"content-type":"application/json"});r.end("{}")})}).listen(8799)
