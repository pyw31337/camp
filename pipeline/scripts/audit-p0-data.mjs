import fs from 'node:fs';
import crypto from 'node:crypto';
const cnt=(a,f)=>{const m={};for(const x of a){const k=f(x);m[k]=(m[k]||0)+1}return m};
const load=f=>{const raw=fs.readFileSync(f,'utf8');return f.endsWith('.ndjson')?raw.trim().split(/\n+/).filter(Boolean).map(l=>JSON.parse(l)):JSON.parse(raw)};
const kind=r=>{const id=String(r.id||r.cid||'');if(id.startsWith('park-'))return 'park';if(id.startsWith('osm-'))return 'osm';if(r.du)return 'dayuse-other';return 'stay'};
for(const f of ['design/renewal/data/catalog.json','camping-atlas/public/data/catalog.json']){
 const j=load(f);const rows=j.campgrounds||[];
 console.log('CATALOG',f,'counts',JSON.stringify(j.counts),'rows',rows.length);
 console.log(' keys',rows[0]&&Object.keys(rows[0]).join(','));
 console.log(' kind',cnt(rows,kind));
 console.log(' kind|status|seasons',cnt(rows,r=>[kind(r),r.status,JSON.stringify(r.seasons)].join('|')));
 console.log(' kind|src',cnt(rows,r=>[kind(r),r.src||r.source||''].join('|')));
 for(const k of ['park','osm','dayuse-other','stay']){const s=rows.find(r=>kind(r)===k);if(s)console.log(' sample',k,JSON.stringify(s).slice(0,900))}
}
for(const f of fs.readdirSync('data/facts').filter(x=>x.endsWith('.ndjson')).map(x=>'data/facts/'+x)){
 const rows=load(f);console.log('FACTS',f,'rows',rows.length,'keys',rows[0]&&Object.keys(rows[0]).join(','));
 console.log(' kind',cnt(rows,kind));
 for(const key of ['status','seasons','season','operating_seasons','operating_status','src','source','cat','du']){
  if(rows.some(r=>key in r))console.log(' ',key,cnt(rows,r=>kind(r)+'|'+JSON.stringify(r[key])));
 }
 for(const k of ['park','osm','stay']){const s=rows.find(r=>kind(r)===k);if(s)console.log(' sample',k,JSON.stringify(s).slice(0,700))}
}
const walk=(d,out=[])=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){if(e.name==='.git'||e.name==='node_modules')continue;const p=d+'/'+e.name;if(e.isDirectory())walk(p,out);else if(/\.(mjs|js|json|md|html)$/.test(e.name)&&fs.statSync(p).size<8000000)out.push(p)}return out};
const pats=['park-','osm-','seasons','사계절','운영중','status'];
for(const f of walk('pipeline')){const t=fs.readFileSync(f,'utf8');const hits=pats.map(p=>[p,t.split(p).length-1]).filter(([,n])=>n);if(hits.length)console.log('PIPE',f,JSON.stringify(hits))}
for(const name of fs.readdirSync('design/renewal')){
 const a='design/renewal/'+name,b='camping-atlas/public/'+name;
 if(fs.existsSync(b)&&fs.statSync(a).isFile()&&fs.statSync(b).isFile()){
  const ha=crypto.createHash('sha256').update(fs.readFileSync(a)).digest('hex');
  const hb=crypto.createHash('sha256').update(fs.readFileSync(b)).digest('hex');
  console.log('TWIN',name,ha===hb?'IDENTICAL':'DIFF',fs.statSync(a).size,fs.statSync(b).size);
 }
}
for(const name of fs.readdirSync('design/renewal/data')){
 const a='design/renewal/data/'+name,b='camping-atlas/public/data/'+name;
 if(fs.existsSync(b)){const ha=crypto.createHash('sha256').update(fs.readFileSync(a)).digest('hex');const hb=crypto.createHash('sha256').update(fs.readFileSync(b)).digest('hex');console.log('TWIN data/'+name,ha===hb?'IDENTICAL':'DIFF',fs.statSync(a).size,fs.statSync(b).size)}
}
