// Gravel-onderzoek (docs/GRAVEL.md): hoeveel meter per wegsoort heeft in de OpenFreeMap-kaarttegels (zoom 14)
// een surface-, bicycle-, foot-, horse- of mtb_scale-waarde? Eenmalige meting, geen onderdeel van de app.
//
//   node tools/gravel/meet_tegels.mjs '{"Kampina":[51.52,5.15,51.62,5.35]}' > uit.ndjson
//
// Gebied = [zuid, west, noord, oost]. Lengtes alleen binnen de tegel (randen dubbel tellen we niet).
// De tegels kennen geen tracktype en smoothness, en surface alleen als paved/unpaved: die meting moet uit het
// Geofabrik-extract (zie docs/GRAVEL.md, stap 0).
import { Lezer, packed, leesWaarde } from '../../public/kern.js'
import { tegelXY } from '../../public/osmtegels.js'
import zlib from 'node:zlib'
const tj = await (await fetch('https://tiles.openfreemap.org/planet')).json()
const url = tj.tiles[0]
const gebieden = JSON.parse(process.argv[2])
const sleutelsGezien = new Map()
function hav(a,b){const R=6371000,r=Math.PI/180;const dl=(b[0]-a[0])*r,dn=(b[1]-a[1])*r;const h=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
for (const [naam,[s,w,n,e]] of Object.entries(gebieden)) {
  const [x0,y0]=tegelXY(n,w), [x1,y1]=tegelXY(s,e)
  const tot = {} // subclass -> {m, surface:{}, bicycle:{}, mtb:{}, ...}
  let tegels=0
  for (let x=x0;x<=x1;x++) for (let y=y0;y<=y1;y++) {
    let buf = Buffer.from(await (await fetch(url.replace('{z}',14).replace('{x}',x).replace('{y}',y))).arrayBuffer())
    if (buf[0]===0x1f) buf = zlib.gunzipSync(buf)
    tegels++
    const l = new Lezer(new Uint8Array(buf))
    while(!l.klaar()){const [nr,t]=l.veld(); if(nr!==3||t!==2){l.sla(t);continue}
      const laag=new Lezer(l.stuk()); let lnaam='',ext=4096; const fs=[],ks=[],vs=[]
      while(!laag.klaar()){const [a,b]=laag.veld(); if(a===1&&b===2) lnaam=new TextDecoder().decode(laag.stuk()); else if(a===2&&b===2) fs.push(laag.stuk()); else if(a===3&&b===2) ks.push(new TextDecoder().decode(laag.stuk())); else if(a===4&&b===2) vs.push(laag.stuk()); else if(a===5&&b===0) ext=laag.varint(); else laag.sla(b)}
      if(lnaam!=='transportation') continue
      const N=2**14, T=N*ext
      for(const f of fs){const fl=new Lezer(f); let tags=[],soort=0,geom=[]
        while(!fl.klaar()){const [a,b]=fl.veld(); if(a===2&&b===2) tags=packed(fl.stuk()); else if(a===3&&b===0) soort=fl.varint(); else if(a===4&&b===2) geom=packed(fl.stuk()); else fl.sla(b)}
        if(soort!==2) continue
        const p={}; for(let i=0;i+1<tags.length;i+=2) p[ks[tags[i]]]=leesWaarde(vs[tags[i+1]])
        for(const k of Object.keys(p)) sleutelsGezien.set(k,(sleutelsGezien.get(k)||0)+1)
        // lengte (alleen binnen de tegel, coordinaten 0..ext)
        let m=0,cx=0,cy=0,prev=null
        for(let i=0;i<geom.length;){const cmd=geom[i]&7,cnt=geom[i]>>3;i++; if(cmd===7) continue
          for(let k=0;k<cnt;k++){const dx=(geom[i]>>>1)^-(geom[i]&1),dy=(geom[i+1]>>>1)^-(geom[i+1]&1);i+=2;cx+=dx;cy+=dy
            const inn = cx>=0&&cy>=0&&cx<=ext&&cy<=ext
            const px=x*ext+cx,py=y*ext+cy; const ll=[Math.atan(Math.sinh(Math.PI*(1-2*py/T)))*180/Math.PI, px/T*360-180]
            if(cmd===2&&prev&&inn&&prev.inn) m+=hav(prev.ll,ll)
            prev={ll,inn}}}
        const sub = p.class==='path'||p.class==='track' ? (p.subclass||p.class) : p.class
        const r = tot[sub] ||= {m:0}
        r.m+=m
        for(const k of ['surface','bicycle','foot','horse','mtb_scale','access']){ const v = p[k]===undefined?'—':String(p[k]); (r[k] ||= {})[v]=(r[k][v]||0)+m }
      }}
  }
  console.log(JSON.stringify({naam,tegels,tot}))
}
console.error('sleutels', JSON.stringify([...sleutelsGezien]))
