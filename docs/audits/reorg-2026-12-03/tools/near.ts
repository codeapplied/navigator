import { readFileSync, writeFileSync } from "fs";
const rows = readFileSync("scratch/audit/inventory.csv","utf8").split("\n").slice(1).filter(Boolean).map(l=>l.match(/^"((?:[^"]|"")*)",([\w:-]+)/)!).map(m=>({id:m[1],scope:m[2]}));
const HOME=process.env.HOME!;
const path=(id:string)=>id.startsWith("~/.claude/")?HOME+"/.claude/"+id.slice(10):id.startsWith("(untracked) ")?HOME+"/navigator/.claude/settings.local.json":process.cwd()+"/"+id;
const T=new Map<string,string>(); for(const r of rows){try{T.set(r.id,readFileSync(path(r.id),"utf8"))}catch{}}
const sh=(t:string)=>{const w=t.toLowerCase().replace(/[^\p{L}\p{N}#]+/gu," ").split(" ").filter(Boolean);const s=new Set<string>();for(let i=0;i+5<=w.length;i++)s.add(w.slice(i,i+5).join(" "));return s};
const S=new Map([...T].filter(([,t])=>t.length>400).map(([k,t])=>[k,sh(t)]));
const ids=[...S.keys()]; const out:string[]=["a,b,containment_of_smaller,jaccard"];
for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){const a=S.get(ids[i])!,b=S.get(ids[j])!;let n=0;const [s,l]=a.size<b.size?[a,b]:[b,a];for(const x of s)if(l.has(x))n++;const c=n/Math.max(1,s.size),jac=n/(a.size+b.size-n);if(c>=0.3||jac>=0.2)out.push(`"${ids[i]}","${ids[j]}",${c.toFixed(2)},${jac.toFixed(2)}`)}
writeFileSync("scratch/audit/near-dups.csv",out.join("\n")+"\n");
// repeated long lines across files
const L=new Map<string,Set<string>>();
for(const[id,t]of T)for(const ln of t.split("\n")){const k=ln.trim();if(k.length>=90&&!k.startsWith("|---"))(L.get(k)??L.set(k,new Set()).get(k)!).add(id)}
const rep=[...L].filter(([,s])=>s.size>1).sort((a,b)=>b[1].size-a[1].size);
writeFileSync("scratch/audit/repeated-lines.txt",rep.map(([k,s])=>`[${s.size}] ${k.slice(0,160)}\n   ${[...s].join("\n   ")}`).join("\n"));
console.log(out.length-1,"pairs;",rep.length,"repeated long lines");
