import fs from 'node:fs';
import path from 'node:path';
const dirs=['design/renewal/data','camping-atlas/public/data','data/facts','data/seeds','data/quality','explore/data'];
for(const d of dirs){try{console.log('DIR',d,fs.readdirSync(d).map(f=>f+':'+fs.statSync(path.join(d,f)).size).join(' '))}catch(e){console.log('DIR',d,'ERR',e.code)}}
const files=['design/renewal/data/catalog.json','camping-atlas/public/data/catalog.json','data/facts/campgrounds.ndjson'];
const cnt=(a,f)=>{const m={};for(const x of a){const k=f(x);m[k]=(m[k]||0)+1}return m};
for(const file of files){
 if(!fs.existsSync(file)){console.log('MISS',file);continue}
 const raw=fs.readFileSync(file,'utf8');
 let rows;
 if(file.endsWith('.ndjson')) rows=raw.trim().split(/\n+/).map(l=>JSON.parse(l));
 else{const j=JSON.parse(raw);console.log(file,'topKeys',Object.keys(j));rows=j.camps||j.places||j.items||j.data||[];if(!Array.isArray(rows))rows=[]}
 console.log('\nFILE',file,'rows',rows.length,'bytes',raw.length);
 if(rows[0])console.log('keys',Object.keys(rows[0]).join(','));
 const id=r=>String(r.id||r.cid||'');
 console.log('prefix',cnt(rows,r=>id(r).split('-')[0]||'(none)'));
 console.log('du',cnt(rows,r=>String(r.du)));
 console.log('cat',cnt(rows,r=>String(r.cat||r.category||r.type)));
 console.log('src',cnt(rows,r=>String(r.src||r.source||r.origin)));
 console.log('status',cnt(rows,r=>String(r.status)));
 console.log('seasons',cnt(rows,r=>JSON.stringify(r.seasons)));
 console.log('combo',cnt(rows,r=>[id(r).split('-')[0],r.du,r.status,Array.isArray(r.seasons)?r.seasons.length:'-'].join('|')));
 for(const p of ['park','osm']){const s=rows.find(r=>id(r).startsWith(p+'-'));if(s)console.log('sample',p,JSON.stringify(s).slice(0,1200))}
 const lic=rows.find(r=>JSON.stringify(r).includes('licensed')||JSON.stringify(r).includes('인허가'));if(lic)console.log('sample licensed-ish',JSON.stringify(lic).slice(0,1200));
}
