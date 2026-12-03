import { readFileSync } from "fs";
const parse=(s:string)=>{const rows:string[][]=[];let r:string[]=[],f="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c=='"'){if(s[i+1]=='"'){f+='"';i++}else q=false}else f+=c}else if(c=='"')q=true;else if(c==","){r.push(f);f=""}else if(c=="\n"){r.push(f);rows.push(r);r=[];f=""}else f+=c}return rows};
const [h,...rows]=parse(readFileSync("scratch/audit/inventory.csv","utf8"));const o=rows.filter(r=>r.length>5).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])));
console.log("rows",o.length);
const sc:Record<string,{n:number,b:number}>={};for(const r of o){(sc[r.scope]??={n:0,b:0});sc[r.scope].n++;sc[r.scope].b+=+r.bytes}console.log(sc);
console.log("zero-inbound docs (navigator-doc):",o.filter(r=>r.scope=="navigator-doc"&&r.inbound_refs=="0").map(r=>r.path).join("\n "));
console.log("top churn:");for(const r of o.sort((a,b)=>+b.edit_sessions-+a.edit_sessions).slice(0,8))console.log(" ",r.path,r.edit_calls,r.edit_sessions);
console.log("no transcript edit:",o.filter(r=>r.edit_calls=="0").length);
const rs=o.filter(r=>r.path.startsWith("docs/research/"));console.log("research",rs.length,rs.reduce((a,r)=>a+ +r.bytes,0));
