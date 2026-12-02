#!/usr/bin/env node
// 새로 모은 웹 언급(out/campground-web.json)을 발행된 상세 데이터에 덧붙인다(지우지 않음).
// 사용: node scripts/merge-collected.mjs [--web <campground-web.json>] [--shorts <campground-shorts.json>] [--social <campground-social.json>] [--data <explore data dir>]
// 소셜(--social): 카카오 다음 검색의 영상·후기·카페·사진 중 상세에 없는 것만 덧붙인다(고캠핑 밖 휴양림·지자체·OSM 장소용, 2026-10-23).
// 숏츠(--shorts): 영상(videos)에 같은 YouTube id가 없는 숏츠·영상(v2 영상 확대 수집)만 덧붙인다(채우기만, 기존 영상 그대로).
// 증분 발행(publish-incremental.sh)이 최신 main 작업 트리에서 부른다.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mergeSocial, mergeWebMentions } from "../lib/merge-collected.mjs";
import { embeddedYoutubeFromDocs, excludeMap, fillShorts } from "../lib/shorts-search.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../../..");
const arg = (n, d = null) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const webPath = arg("--web");
const shortsPath = arg("--shorts");
const socialPath = arg("--social");
const dataDir = resolve(arg("--data", join(root, "camping-atlas/public/explore/data")));
if (shortsPath && existsSync(shortsPath)) {
  const sh = JSON.parse(readFileSync(shortsPath, "utf8"));
  const t = { camps: 0, fromZero: 0, added: 0 };
  for (const [id, r] of Object.entries(sh.campgrounds ?? {})) {
    // v2: 영상 확대 수집(videos)도 함께 — 수집기가 이미 판정해 내보낸 목록이다.
    const items = [...(r?.shorts ?? []), ...(r?.videos ?? [])];
    if (!items.length) continue;
    const p = join(dataDir, "camps", `${id}.json`);
    if (!existsSync(p)) continue;
    const d = JSON.parse(readFileSync(p, "utf8"));
    const before = d.videos?.length ?? 0;
    const f = fillShorts(d.videos ?? [], items);
    if (!f.added.length) continue;
    d.videos = f.videos;
    writeFileSync(p, JSON.stringify(d));
    t.camps++; t.added += f.added.length; if (!before) t.fromZero++;
  }
  console.log(`숏츠 병합: ${t.camps}곳(영상 없던 곳 ${t.fromZero}곳) · 숏츠 ${t.added}개`);
  // 검증된 블로그·카페 후기 본문/스니펫에 이미 포함된 YouTube 링크도 영상 칸에 누락 없이 반영한다.
  const excl = existsSync(join(root, "pipeline/registry/shorts-exclude.json"))
    ? excludeMap(JSON.parse(readFileSync(join(root, "pipeline/registry/shorts-exclude.json"), "utf8")))
    : {};
  const campsDir = join(dataDir, "camps");
  let embCamps = 0, embAdded = 0;
  if (existsSync(campsDir)) {
    for (const file of readdirSync(campsDir).filter((f) => f.endsWith(".json"))) {
      const id = file.replace(/\.json$/, "");
      const fp = join(campsDir, file);
      const d = JSON.parse(readFileSync(fp, "utf8"));
      const emb = embeddedYoutubeFromDocs(d, { exclude: excl[id] ?? [] });
      if (!emb.length) continue;
      const f = fillShorts(d.videos ?? [], emb);
      if (!f.added.length) continue;
      d.videos = f.videos;
      writeFileSync(fp, JSON.stringify(d));
      embCamps++; embAdded += f.added.length;
    }
  }
  if (embAdded) console.log(`후기 링크 유튜브 추출: ${embCamps}곳 · 영상 ${embAdded}개`);
  // 목록 카탈로그의 영상 수(soc[1])도 상세에 맞춘다(t39 #45 감사: 숏츠만 붙고 목록엔 ‘영상 0’이 남던 32곳). 늘리기만 한다.
  syncVideoCounts(dataDir);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `### 숏츠 화면 반영\n\n- 숏츠가 새로 붙은 캠핑장: ${t.camps}곳\n- 그중 영상이 하나도 없던 곳: ${t.fromZero}곳\n- 붙인 숏츠: ${t.added}개\n`, { flag: "a" });
}
if (socialPath && existsSync(socialPath)) {
  const so = JSON.parse(readFileSync(socialPath, "utf8"));
  // 같은 검색 사진이 3곳 이상에 붙으면 매칭이 의심스럽다(build-explore-data와 같은 기준)
  const thumbCamps = new Map();
  for (const [cid, r] of Object.entries(so.campgrounds ?? {})) for (const x of r.image ?? []) if (x.thumb) thumbCamps.set(x.thumb, (thumbCamps.get(x.thumb) ?? 0) + 1);
  const sharedThumb = (t) => (thumbCamps.get(t) ?? 0) >= 3;
  const t = { camps: 0, fromZero: 0, videos: 0, posts: 0, images: 0 };
  for (const [id, r] of Object.entries(so.campgrounds ?? {})) {
    const p = join(dataDir, "camps", `${id}.json`);
    if (!existsSync(p)) continue;
    const d = JSON.parse(readFileSync(p, "utf8"));
    const before = d.videos?.length ?? 0, checked = d.social_checked_at;
    const a = mergeSocial(d, r, { sharedThumb });
    if (!a.videos && !a.posts && !a.images && checked === d.social_checked_at) continue;
    writeFileSync(p, JSON.stringify(d));
    t.camps++; t.videos += a.videos; t.posts += a.posts; t.images += a.images; if (!before && a.videos) t.fromZero++;
  }
  console.log(`소셜 병합: ${t.camps}곳 · 영상 ${t.videos}(영상 없던 곳 ${t.fromZero}곳) · 글 ${t.posts} · 사진 ${t.images}`);
  syncVideoCounts(dataDir);
}
if (!webPath) process.exit(0);
if (!webPath || !existsSync(webPath)) { console.log(`웹 언급 파일이 없어 건너뜁니다: ${webPath}`); process.exit(0); }

const web = JSON.parse(readFileSync(webPath, "utf8"));
const total = { camps: 0, docs: 0, prices: 0, bodies: 0 };
for (const [id, w] of Object.entries(web.campgrounds ?? {})) {
  const p = join(dataDir, "camps", `${id}.json`);
  if (!existsSync(p)) continue;
  const d = JSON.parse(readFileSync(p, "utf8"));
  const a = mergeWebMentions(d, w, web.bodies ?? {});
  if (!a.docs && !a.prices && !a.bodies) continue;
  writeFileSync(p, JSON.stringify(d));
  total.camps++; total.docs += a.docs; total.prices += a.prices; total.bodies += a.bodies;
}
console.log(`웹 언급 병합: ${total.camps}곳 · 새 글 ${total.docs} · 요금 언급 ${total.prices} · 본문 문장 붙임 ${total.bodies}`);

/** 카탈로그(campgrounds.json · campgrounds.lite.json · catx/*.json)의 soc[1]을 상세 videos 수 이상으로 맞춘다. 줄이지 않는다. */
export function syncVideoCounts(dir) {
  const cache = new Map();
  const vids = (id) => {
    if (!cache.has(id)) { const p = join(dir, "camps", `${id}.json`); let n = null; if (existsSync(p)) { try { n = (JSON.parse(readFileSync(p, "utf8")).videos ?? []).length; } catch {} } cache.set(id, n); }
    return cache.get(id);
  };
  const fix = (c) => { if (!c?.id) return false; const s = Array.isArray(c.soc) ? c.soc : [0, 0, 0]; const n = vids(String(c.id)); if (n == null || n <= (s[1] ?? 0)) return false; c.soc = [s[0] ?? 0, n, s[2] ?? 0]; return true; };
  const files = ["campgrounds.json", "campgrounds.lite.json"].map((f) => join(dir, f));
  const cx = join(dir, "catx");
  if (existsSync(cx)) for (const f of readdirSync(cx)) if (f.endsWith(".json")) files.push(join(cx, f));
  let changed = 0;
  for (const f of files) {
    if (!existsSync(f)) continue;
    const j = JSON.parse(readFileSync(f, "utf8"));
    const list = Array.isArray(j) ? j : Array.isArray(j.camps) ? j.camps : Array.isArray(j.campgrounds) ? j.campgrounds : Object.values(j);
    let n = 0; for (const c of list) if (fix(c)) n++;
    if (n) { writeFileSync(f, JSON.stringify(j)); changed += n; }
  }
  console.log(`목록 영상 수 맞춤: ${changed}건`);
  return changed;
}
