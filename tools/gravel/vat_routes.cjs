// Vat docs/gravel/meting-routes.ndjson samen per bron: node tools/gravel/vat_routes.cjs docs/gravel/meting-routes.ndjson
const fs=require("fs");const rs=fs.readFileSync(process.argv[2],"utf8").trim().split("\n").map(JSON.parse);
const med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
const groepen={stoop:"Veluwe (Stoopendaal)",kokkie:"Salland (KokkieBikes)",cd:"heel NL (Cycling Destination)"};
const per=[];
for(const g of [...Object.keys(groepen),"alle"]){const sel=rs.filter(r=>g==="alle"||r.route.startsWith(g+"-"));let N=0,onv=0,onvLeeg=0,onvJa=0,nee=0,fp=0,rust=0,drukk=0,pad=0,mtb=0,geen=0;const km=[],onvP=[];
for(const r of sel){const n=r.punten;N+=n;let o=0,ne=0;for(const [k,v] of Object.entries(r.telling.combi||{})){const [so,sf,bi]=k.split("|");const of=sf==="unpaved"||(sf==="—"&&["track","path","bridleway"].includes(so));if(of){onv+=v;o+=v;if(bi==="—")onvLeeg+=v;else if(["yes","designated","permissive"].includes(bi))onvJa+=v}if(bi==="no"||bi==="private"){nee+=v;ne+=v}if(so==="cycleway")fp+=v;if(so==="minor"||so==="service")rust+=v;if(["tertiary","secondary","primary","trunk"].includes(so))drukk+=v;if(["path","footway","bridleway"].includes(so))pad+=v}
geen+=r.telling.soort["geen weg binnen 15 m"]||0;
const m=r.telling.mtb||{};mtb+=n-(m["—"]||0)-(r.telling.soort["geen weg binnen 15 m"]||0);km.push(r.km);onvP.push(o/n*100);if(g==="alle")per.push([r.route,r.km,(o/n*100).toFixed(0),(ne/n*100).toFixed(1)])}
const p=x=>(x/N*100).toFixed(1)+"%";
console.log(groepen[g]||"alle 30",sel.length,"routes | km mediaan",med(km),"| onverhard",p(onv),"(mediaan per route",med(onvP).toFixed(0)+"%) | onverhard: bicycle=ja",(onvJa/onv*100).toFixed(0)+"%, zonder tag",(onvLeeg/onv*100).toFixed(0)+"% | bicycle=no",p(nee),"| fietspad",p(fp),"| rustige weg",p(rust),"| tertiary+",p(drukk),"| pad/voetpad/ruiterpad",p(pad),"| mtb_scale",p(mtb),"| geen match",p(geen))}
console.log(per.map(x=>x.join(" | ")).join("\n"))
