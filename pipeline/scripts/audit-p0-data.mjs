import fs from 'node:fs';
const cnt=(a,f)=>{const m={};for(const x of a){const k=f(x);m[k]=(m[k]||0)+1}return m};
const kind=r=>{const id=String(r.id||r.cid||'');if(id.startsWith('park-'))return 'park';if(id.startsWith('osm-'))return 'osm';if(r.du)return 'dayuse-other';return 'stay'};
const f='camping-atlas/public/explore/data/campgrounds.json';
const rows=JSON.parse(fs.readFileSync(f,'utf8'));
console.log('EXPLORE',f,'rows',rows.length,'keys',Object.keys(rows[0]).join(','));
console.log('kind',cnt(rows,kind));
console.log('kind|status|seasons',cnt(rows,r=>[kind(r),r.status,JSON.stringify(r.seasons)].join('|')));
const files=['pipeline/lib/web-catalog.mjs','pipeline/lib/campground-profile.mjs','pipeline/scripts/quality-ledger.mjs','pipeline/scripts/promote-licensed-campgrounds.mjs','pipeline/scripts/build-public-leisure.mjs','pipeline/scripts/build-explore-data.mjs','pipeline/scripts/publish-explorer-pages.mjs'];
const re=/season|status|사계절|운영|영업|park|osm|campgrounds|totals|REPORT|캠핑장|explore|shell/i;
for(const file of files){console.log('\n==',file);fs.readFileSync(file,'utf8').split('\n').forEach((l,i)=>{if(re.test(l))console.log((i+1)+': '+l.trim().slice(0,260))})}
