import fs from 'node:fs';
const cnt=(a,f)=>{const m={};for(const x of a){const k=f(x);m[k]=(m[k]||0)+1}return m};
const kind=r=>{const id=String(r.id||r.cid||'');if(id.startsWith('park-'))return 'park';if(id.startsWith('osm-'))return 'osm';if(r.du)return 'dayuse-other';return 'stay'};
const j=JSON.parse(fs.readFileSync('camping-atlas/public/data/catalog.json','utf8'));
const rows=j.campgrounds||[];
console.log('CATALOG counts',JSON.stringify(j.counts),'rows',rows.length,'keys',Object.keys(rows[0]).join(','));
console.log('kind',cnt(rows,kind));
console.log('kind|status|seasons',cnt(rows,r=>[kind(r),r.status,JSON.stringify(r.seasons)].join('|')));
console.log('kind|cat',cnt(rows,r=>[kind(r),r.cat].join('|')));
for(const k of ['park','osm','dayuse-other']){const s=rows.find(r=>kind(r)===k);console.log('sample',k,JSON.stringify(s))}
const stayAll=rows.filter(r=>kind(r)==='stay'&&JSON.stringify(r.seasons)==='["봄","여름","가을","겨울"]');
console.log('stay all-seasons',stayAll.length,'sample',JSON.stringify(stayAll[0]));
const files=['pipeline/lib/web-catalog.mjs','pipeline/lib/campground-profile.mjs','pipeline/scripts/apply-dayuse-seed.mjs','pipeline/scripts/build-dayuse-osm.mjs','pipeline/scripts/build-public-leisure.mjs','pipeline/scripts/promote-licensed-campgrounds.mjs','pipeline/scripts/quality-ledger.mjs','pipeline/scripts/publish-explorer-pages.mjs','pipeline/scripts/build-collect-stats.mjs','pipeline/lib/fact-store.mjs','pipeline/lib/explore-data.mjs'];
const re=/season|status|사계절|운영|영업|park-|osm-|campgrounds|counts|dayuse|du\b/i;
for(const f of files){
 if(!fs.existsSync(f)){console.log('MISS',f);continue}
 console.log('\n==',f);
 fs.readFileSync(f,'utf8').split('\n').forEach((l,i)=>{if(re.test(l))console.log((i+1)+': '+l.trim().slice(0,240))});
}
console.log('\nAPP status/seasons lines');
fs.readFileSync('design/renewal/app.js','utf8').split('\n').forEach((l,i)=>{if(/\.status|\.seasons|status:|seasons:/.test(l))console.log((i+1)+': '+l.trim().slice(0,240))});
