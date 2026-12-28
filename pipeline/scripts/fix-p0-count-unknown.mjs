// P0 데이터 검증 수정 (멱등):
// 1) 공원·OSM 장소(park-/osm-)를 캠핑장 총계에서 분리한다.
// 2) 근거 없이 일괄 부여된 계절·운영 상태 기본값을 미확인으로 바꾼다.
//    - 당일 장소(공원·OSM·큐레이션): 운영 상태 근거 없음 -> 미확인
//    - 인허가 승격 캠핑장: 영업 상태는 인허가 실제 값 유지, 계절 근거 없음 -> 미확인(빈 값)
import fs from 'node:fs';

const ALL_SEASONS = JSON.stringify(['봄', '여름', '가을', '겨울']);
const isParkOsm = (r) => /^(park|osm)-/.test(String(r.id || r.cid || ''));
const isDayuse = (r) => isParkOsm(r) || Boolean(r.du);
let changed = 0;
const log = (...a) => console.log(...a);

function sub(file, pattern, replacement, label) {
  if (!fs.existsSync(file)) { log('MISS', file, label); return; }
  const before = fs.readFileSync(file, 'utf8');
  const matches = before.match(pattern);
  if (!matches) { log('NOOP', file, label); return; }
  fs.writeFileSync(file, before.replace(pattern, replacement));
  changed += matches.length;
  log('EDIT', file, label, matches.length);
}

// --- 생성기: 카운트 정의 ---
sub('pipeline/scripts/quality-ledger.mjs',
  /campgrounds:\s*camps\.length/,
  "places: camps.length, campgrounds: camps.filter((c) => !/^(park|osm)-/.test(c.cid) && !c.du).length, park_osm_places: camps.filter((c) => /^(park|osm)-/.test(c.cid)).length, dayuse_places: camps.filter((c) => /^(park|osm)-/.test(c.cid) || c.du).length",
  'totals 분리');
{
  const f = 'pipeline/scripts/quality-ledger.mjs';
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  const i = lines.findIndex((l) => l.includes('캠핑장 **'));
  if (i >= 0 && !lines[i].includes('전체 장소')) {
    const indent = lines[i].match(/^\s*/)[0];
    lines[i] = indent + "`- 전체 장소 **${totals.places.toLocaleString('ko-KR')}곳** (캠핑장 ${totals.campgrounds.toLocaleString('ko-KR')}곳 · 공원·OSM 장소 ${totals.park_osm_places.toLocaleString('ko-KR')}곳 · 당일 장소 ${totals.dayuse_places.toLocaleString('ko-KR')}곳)`,";
    fs.writeFileSync(f, lines.join('\n'));
    changed++; log('EDIT', f, 'REPORT 총계 라벨');
  } else log('NOOP', f, 'REPORT 총계 라벨', i);
}

// --- 생성기: 일괄 기본값 ---
sub('pipeline/scripts/apply-dayuse-seed.mjs', /status:\s*"운영"/g, 'status: "미확인"', '당일 상태');
sub('pipeline/scripts/apply-dayuse-seed.mjs', /OPERATING_STATUS", value: "OPEN", status: "CONFIRMED"/g, 'OPERATING_STATUS", value: "UNKNOWN", status: "UNKNOWN"', '당일 상태 fact');
sub('pipeline/scripts/build-dayuse-osm.mjs', /status:\s*"운영"/g, 'status: "미확인"', 'OSM 상태');
sub('pipeline/scripts/build-public-leisure.mjs', /status:\s*"운영"/g, 'status: "미확인"', '공공여가 상태');
sub('pipeline/lib/explore-data.mjs', /status:\s*"운영"/g, 'status: "미확인"', '파일럿 상태');
sub('pipeline/lib/explore-data.mjs', /seasons:\s*\["봄",\s*"여름",\s*"가을",\s*"겨울"\]/g, 'seasons: []', '파일럿 계절');
sub('pipeline/scripts/promote-licensed-campgrounds.mjs', /seasons:\s*\["봄",\s*"여름",\s*"가을",\s*"겨울"\]/g, 'seasons: []', '인허가 계절');
sub('pipeline/scripts/promote-licensed-campgrounds.mjs', /"SEASON",\s*"사계절"/g, '"SEASON", "미확인"', '인허가 계절 fact');
{
  const f = 'pipeline/scripts/promote-licensed-campgrounds.mjs';
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  const kept = lines.filter((l) => !/OPEN_(SPRING|SUMMER|FALL|WINTER)/.test(l));
  if (kept.length !== lines.length) { fs.writeFileSync(f, kept.join('\n')); changed += lines.length - kept.length; log('EDIT', f, '계절별 개장 fact 제거', lines.length - kept.length); }
}

// --- 데이터: 행 단위 변환 ---
function fixRow(r) {
  let n = 0;
  if (isDayuse(r) && r.status === '운영') { r.status = '미확인'; n++; }
  if (r.status === '영업' && JSON.stringify(r.seasons) === ALL_SEASONS) { delete r.seasons; n++; }
  return n;
}
function fixJson(file, rowsOf) {
  if (!fs.existsSync(file)) { log('MISS', file); return; }
  const raw = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(raw);
  let n = 0;
  for (const r of rowsOf(data)) n += fixRow(r);
  const indent = raw.includes('\n  ') ? 2 : raw.includes('\n ') ? 1 : 0;
  fs.writeFileSync(file, JSON.stringify(data, null, indent) + (raw.endsWith('\n') ? '\n' : ''));
  changed += n; log('DATA', file, n);
}
fixJson('camping-atlas/public/explore/data/campgrounds.json', (d) => d);
fixJson('data/registry/dayuse-osm.json', (d) => d.places || d.items || d);
fixJson('data/registry/dayuse-seed.json', (d) => d.places || d.items || d);

function fixNdjson(file, fn) {
  if (!fs.existsSync(file)) { log('MISS', file); return; }
  const raw = fs.readFileSync(file, 'utf8');
  const out = [];
  let n = 0;
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    const r = JSON.parse(line);
    const res = fn(r);
    if (res === null) { n++; continue; }
    n += res; out.push(JSON.stringify(r));
  }
  fs.writeFileSync(file, out.join('\n') + '\n');
  changed += n; log('DATA', file, n);
}
fixNdjson('data/facts/campgrounds.ndjson', fixRow);
fixNdjson('data/facts/season.ndjson', (r) => {
  if (r.source === 'localdata' && /^OPEN_(SPRING|SUMMER|FALL|WINTER)$/.test(r.attr)) return null;
  let n = 0;
  if (r.source === 'dayuse_seed' && r.attr === 'OPERATING_STATUS' && r.value === 'OPEN') { r.value = 'UNKNOWN'; r.status = 'UNKNOWN'; n++; }
  if (r.source === 'localdata' && r.attr === 'SEASON' && r.value === '사계절') { r.value = '미확인'; r.status = 'UNKNOWN'; n++; }
  return n;
});

// --- 검증 ---
const rows = JSON.parse(fs.readFileSync('camping-atlas/public/explore/data/campgrounds.json', 'utf8'));
const parkOsm = rows.filter(isParkOsm).length;
const campgrounds = rows.filter((r) => !isDayuse(r)).length;
const dayuse = rows.filter(isDayuse).length;
log('VERIFY places', rows.length, 'campgrounds', campgrounds, 'park_osm', parkOsm, 'dayuse', dayuse);
const badStatus = rows.filter((r) => isDayuse(r) && r.status === '운영').length;
const badSeasons = rows.filter((r) => r.status === '영업' && JSON.stringify(r.seasons) === ALL_SEASONS).length;
log('VERIFY badStatus', badStatus, 'badSeasons', badSeasons, 'changed', changed);
if (badStatus || badSeasons) process.exit(1);

// --- 보완: 실제 경로·필드명이 달라도 닿도록 탐색 변환 ---
sub('pipeline/scripts/apply-dayuse-seed.mjs', /"운영[^"]*"/g, '"미확인"', '당일 상태 일반');
sub('pipeline/scripts/promote-licensed-campgrounds.mjs', /사계절/g, '미확인', '인허가 계절 일반');
sub('pipeline/scripts/quality-ledger.mjs', /캠핑장 \$\{[^}]*\}곳/, () => "전체 장소 ${totals.places.toLocaleString('ko-KR')}곳 (캠핑장 ${totals.campgrounds.toLocaleString('ko-KR')}곳 · 공원·OSM 장소 ${totals.park_osm_places.toLocaleString('ko-KR')}곳 · 당일 장소 ${totals.dayuse_places.toLocaleString('ko-KR')}곳)", 'REPORT 총계 일반');
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = d + '/' + e.name; if (e.isDirectory()) walk(p, out); else out.push(p); } return out; };
for (const f of walk('data')) {
  const base = f.split('/').pop();
  if (/^dayuse-.*\.json$/.test(base)) {
    const raw = fs.readFileSync(f, 'utf8');
    const n = (raw.match(/"status":\s*"운영"/g) || []).length;
    if (n) { fs.writeFileSync(f, raw.replace(/"status":(\s*)"운영"/g, '"status":$1"미확인"')); log('DATA', f, n); }
    else log('DATA-NOOP', f, raw.slice(0, 200));
  }
  if (base === 'season.ndjson' || base === 'campgrounds.ndjson') {
    const lines = fs.readFileSync(f, 'utf8').split('\n').filter((l) => l.trim());
    if (lines[0]) log('SAMPLE', f, lines[0].slice(0, 300));
    const out = [];
    let n = 0;
    for (const line of lines) {
      const r = JSON.parse(line);
      const s = JSON.stringify(r);
      if (base === 'season.ndjson') {
        if (s.includes('localdata') && /OPEN_(SPRING|SUMMER|FALL|WINTER)/.test(s)) { n++; continue; }
        if (s.includes('dayuse_seed') && s.includes('OPERATING_STATUS')) {
          for (const k of Object.keys(r)) { if (r[k] === 'OPEN') { r[k] = 'UNKNOWN'; n++; } if (r[k] === 'CONFIRMED') { r[k] = 'UNKNOWN'; n++; } }
        }
        if (s.includes('localdata') && s.includes('SEASON')) {
          for (const k of Object.keys(r)) { if (r[k] === '사계절') { r[k] = '미확인'; n++; } if (r[k] === 'CONFIRMED' && s.includes('사계절')) { r[k] = 'UNKNOWN'; n++; } }
        }
      } else if (isDayuse(r)) {
        for (const k of Object.keys(r)) if (r[k] === '운영') { r[k] = '미확인'; n++; }
      }
      out.push(JSON.stringify(r));
    }
    fs.writeFileSync(f, out.join('\n') + '\n');
    log('DATA', f, n);
  }
}

for (const f of walk('pipeline/registry')) {
  const base = f.split('/').pop();
  if (/^dayuse-.*\.json$/.test(base)) {
    const raw = fs.readFileSync(f, 'utf8');
    const n = (raw.match(/"status":\s*"운영"/g) || []).length;
    if (n) { fs.writeFileSync(f, raw.replace(/"status":(\s*)"운영"/g, '"status":$1"미확인"')); log('DATA', f, n); }
    else log('DATA-NOOP', f);
  }
}

// --- 표기 보정: 중복 총계·테마·계절 fact 등급 ---
sub('pipeline/scripts/promote-licensed-campgrounds.mjs', /themes: \["미확인"\]/g, 'themes: []', '테마 보정');
sub('pipeline/scripts/promote-licensed-campgrounds.mjs', /value: "봄·여름·가을·겨울 운영 \(미확인\)", grade: "CONFIRMED"/g, 'value: "미확인", grade: "UNKNOWN"', '계절 fact 보정');
{
  const f = 'pipeline/scripts/quality-ledger.mjs';
  const before = fs.readFileSync(f, 'utf8');
  const after = before.replace(/전체 장소 \$\{totals\.places[^\n]*?당일 장소 \$\{totals\.dayuse_places[^}]*\}곳\)/, () => "전체 장소 ${totals.places.toLocaleString('ko-KR')}곳 (캠핑장 ${totals.campgrounds.toLocaleString('ko-KR')}곳 · 공원·OSM 장소 ${totals.park_osm_places.toLocaleString('ko-KR')}곳)");
  if (after !== before) { fs.writeFileSync(f, after); log('EDIT', f, '총계 중복 보정'); }
}

// --- 보정: 미확인 fact는 등급 enum에 없으므로 부재로 표현한다 ---
{
  const f = 'pipeline/scripts/promote-licensed-campgrounds.mjs';
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  const kept = lines.filter((l) => !(l.includes('SEASON') && l.includes('미확인')));
  if (kept.length !== lines.length) { fs.writeFileSync(f, kept.join('\n')); log('EDIT', f, '계절 fact 줄 제거', lines.length - kept.length); }
}
for (const f of walk('data')) {
  if (!f.endsWith('season.ndjson')) continue;
  const lines = fs.readFileSync(f, 'utf8').split('\n').filter((l) => l.trim());
  const out = [];
  let n = 0;
  for (const line of lines) {
    const r = JSON.parse(line);
    const s = JSON.stringify(r);
    if ((s.includes('SEASON') || s.includes('OPERATING_STATUS')) && (s.includes('"UNKNOWN"') || s.includes('미확인'))) { n++; continue; }
    out.push(line);
  }
  fs.writeFileSync(f, out.join('\n') + '\n');
  log('DATA', f, '미확인 fact 제거', n);
}
