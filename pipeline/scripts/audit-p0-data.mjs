import fs from 'node:fs';
import crypto from 'node:crypto';
const cnt=(a,f)=>{const m={};for(const x of a){const k=f(x);m[k]=(m[k]||0)+1}return m};
const kind=r=>{const id=String(r.id||r.cid||'');if(id.startsWith('park-'))return 'park';if(id.startsWith('osm-'))return 'osm';if(r.du)return 'dayuse-other';return 'stay'};
for(const f of ['explore/data/campgrounds.json','camping-atlas/public/explore/data/campgrounds.json']){
 const rows=JSON.parse(fs.readFileSync(f,'utf8'));
 console.log('EXPLORE',f,'rows',rows.length,'keys',Object.keys(rows[0]).join(','));
 console.log('kind',cnt(rows,kind));
 console.log('kind|status|seasons',cnt(rows,r=>[kind(r),r.status,JSON.stringify(r.seasons)].join('|')));
 console.log('hash',crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'));
}
const files=['pipeline/lib/web-catalog.mjs','pipeline/lib/campground-profile.mjs','pipeline/scripts/quality-ledger.mjs','pipeline/scripts/promote-licensed-campgrounds.mjs','pipeline/scripts/build-public-leisure.mjs'];
const re=/season|status|사계절|운영|영업|park|osm|campgrounds|totals|REPORT|캠핑장/i;
for(const f of files){console.log('\n==',f);fs.readFileSync(f,'utf8').split('\n').forEach((l,i)=>{if(re.test(l))console.log((i+1)+': '+l.trim().slice(0,260))})}
