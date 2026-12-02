#!/usr/bin/env node
// 전국 캠핑장 원자 사실 저장소를 만든다(lib/fact-store.mjs, 속성 사전 registry/attribute-dictionary.json).
// 쓰기(커밋되는 공유 원장, 에이전트가 grep·jq·SQL로 바로 쓴다):
//   data/facts/campgrounds.ndjson      캠핑장 기준표(id·이름·지역·좌표) 1곳 1행
//   data/facts/{group}.ndjson          속성 묶음별 사실 1건 1행(power·fire·price·amenity·review …)
//   data/facts/attributes.json         속성 사전 사본 + 속성별 커버리지(곳 수·등급별 건수)
//   data/facts/manifest.json           생성 시각·행 수·파일 목록·원천별 건수
// 선택(--sqlite): pipeline/out/facts.sqlite (node:sqlite, 커밋 안 함) — 같은 내용을 SQL로 조회.
// data-sync가 build-campground-profiles.mjs 뒤에 실행한다.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ATTR, DICTIONARY, GRADE_RANK, SOURCES, factsOf, validateFacts } from "../lib/fact-store.mjs";
import { CATEGORIES as NEARBY_CATS } from "../lib/nearby-licensed.mjs";
import { extractSiteDetails, hostOf } from "../lib/operator-site.mjs";
import { refineCampFacts } from "../lib/fact-refine.mjs";
import { digestReviews } from "../lib/review-digest.mjs";
import { operatorFormFacts } from "../lib/operator-form.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../../..");
const dataDir = join(root, "camping-atlas/public/explore/data");
const outDir = join(root, "data/facts");
const readJson = (p, d) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : d);
const camps = readJson(join(dataDir, "campgrounds.json"), []);
const sites = readJson(join(root, "pipeline/registry/operator-site-snippets.json"), {}).campgrounds ?? {};
const kakao = readJson(join(root, "pipeline/registry/kakao-places.json"), {}).campgrounds ?? {};
const naverReg = readJson(join(root, "pipeline/registry/naver-places.json"), {}).campgrounds ?? {};
const nearbyReg = readJson(join(root, "pipeline/registry/nearby-licensed.json"), null);
const localFeeReg = readJson(join(root, "pipeline/registry/local-fee-facts.json"), null);
const forestMatchesReg = readJson(join(root, "pipeline/registry/forest-matches.json"), null);
const ytFactsReg = readJson(join(root, "pipeline/registry/youtube-facts.json"), {}).camps ?? {};
// 범주 → 원천 업종 페이지(첫 번째 원천) URL
const nearbyUrls = Object.fromEntries(NEARBY_CATS.map((c) => [c.code, nearbyReg?.sources?.find((s) => s.slug === c.from[0] && s.page_url)?.page_url ?? "https://www.localdata.go.kr/"]));
const nearbyOf = (id) => (nearbyReg?.campgrounds?.[id] ? { places: nearbyReg.campgrounds[id], urls: nearbyUrls, at: nearbyReg.generated_at } : null);

// 여러 캠핑장이 같이 쓰는 홈페이지 호스트(지자체 통합 예약 등)의 문장은 특정 캠핑장의 사실로 쓰지 않는다.
const host = (u) => hostOf(u ?? "")?.replace(/^www\./, "") ?? null;
const hostCount = new Map();
for (const c of camps) for (const h of new Set([host(c.homepage), host(sites[c.id]?.url)].filter(Boolean))) hostCount.set(h, (hostCount.get(h) ?? 0) + 1);

const now = new Date().toISOString();
const facts = [];
const registry = [];
for (const c of camps) {
  const path = join(dataDir, "camps", `${c.id}.json`);
  const d = readJson(path, null);
  const s = sites[c.id];
  const shared = [host(c.homepage), host(s?.url)].some((h) => h && (hostCount.get(h) ?? 0) > 1);
  const site = s?.status === "OK" && s.snippets?.length && !shared ? s : null;
  const details = site ? extractSiteDetails(site.snippets.map((x) => x.text)) : null;
  const digest = d ? digestReviews(c.name, [...(d.reviews ?? []), ...(d.cafe ?? [])], { min: 1, top: 99, regions: [c.sigungu, c.sido] }) : null;
  facts.push(...factsOf(c, d, { site, details, digest, kakao: kakao[c.id] ?? null, nearby: nearbyOf(c.id), naver: naverReg[c.id] ?? null }));
  registry.push({ cid: String(c.id), name: c.name, sido: c.sido ?? null, sigungu: c.sigungu ?? null, lat: c.lat ?? null, lng: c.lng ?? null, gc_url: c.gc_url ?? null, gc_at: c.modified_at ?? null, kakao_place_id: kakao[c.id]?.place?.id ?? null });
}

// 운영자 셀프 등록(소유자 승인분, registry/operator-submissions.json — export-operator-submissions.mjs)
{
  const known = new Set(camps.map((c) => String(c.id)));
  const items = (readJson(join(root, "pipeline/registry/operator-submissions.json"), null)?.items ?? []).filter((it) => known.has(it.cid));
  facts.push(...operatorFormFacts(items));
}

// 지자체 공개 데이터(조례·표준데이터 요금 및 사이트 수) 적재
if (localFeeReg?.facts?.length) {
  const hintMap = {
    "여주 금은모래": "484",
    "구미 구미캠핑장": "362",
    "화성 향남": "7096",
  };
  for (const f of localFeeReg.facts) {
    let cid = null;
    for (const [k, id] of Object.entries(hintMap)) {
      if (f.camp_hint.includes(k)) { cid = id; break; }
    }
    if (!cid) continue;
    const url = f.camp_hint.includes("여주") ? "https://www.data.go.kr/"
      : f.camp_hint.includes("구미") ? "https://www.gumi.go.kr/"
      : "https://hsuco.or.kr/";
    const at = localFeeReg.generated_at ?? now;
    if (f.attribute === "SITE_COUNT") {
      const cnt = Number(f.value);
      if (Number.isFinite(cnt)) {
        facts.push({ cid, attr: "SITE_TOTAL", value: cnt, grade: "CONFIRMED", src: "local_gov", url, at, text: `${cnt}면` });
      }
    } else if (f.attribute === "PRICE_NIGHT") {
      const prices = (String(f.value).match(/\d{4,6}/g) || []).map(Number).filter((n) => n >= 5000 && n <= 500000);
      for (const p of [...new Set(prices)]) {
        facts.push({ cid, attr: "PRICE_NIGHT", value: p, grade: "CONFIRMED", src: "local_gov", url, at, text: f.value });
      }
    }
  }
}

// 국립자연휴양림 매칭 사실(forest-matches.json) 적재
if (forestMatchesReg?.matches?.length) {
  for (const m of forestMatchesReg.matches) {
    if (!m.matched_camp_id || m.match_confidence === "none") continue;
    const cid = String(m.matched_camp_id);
    const url = m.reservation || "https://www.foresttrip.go.kr/";
    const at = forestMatchesReg.generated_at ?? now;
    facts.push({ cid, attr: "BOOKING_CHANNEL", value: "foresttrip", grade: "CONFIRMED", src: "operator_homepage", url, at, text: "숲나들e(국립자연휴양림 예약)" });
    facts.push({ cid, attr: "OPERATOR_TYPE", value: "NATURAL_RECREATION_FOREST", grade: "CONFIRMED", src: "operator_homepage", url, at, text: "국립자연휴양림" });
    facts.push({ cid, attr: "FIRE_RULE", value: "CHARCOAL_ONLY", grade: "CONFIRMED", src: "operator_homepage", url, at, text: "산림보호법에 따른 숯만 허용(장작 금지)" });
    if (m.phone) {
      facts.push({ cid, attr: "PHONE", value: m.phone, grade: "CONFIRMED", src: "operator_homepage", url, at });
    }
  }
}

// 유튜브 설명·자막 추출 사실(registry/youtube-facts.json) 적재
{
  const known = new Set(camps.map((c) => String(c.id)));
  for (const [cid, list] of Object.entries(ytFactsReg)) {
    if (!known.has(String(cid)) || !Array.isArray(list)) continue;
    for (const y of list) {
      let attr = y?.attr;
      let val = y?.value;
      if (attr === "HOT_WATER_OPERATING") { attr = "HOT_WATER"; val = true; }
      else if (attr === "PARKING_MODE") {
        val = val === "SITE_ADJACENT" ? "SITE_SIDE" : val === "CART_REQUIRED" ? "CART" : val;
      } else if ((attr === "POWER_MAX_W" || attr === "POWER_MAX_A" || attr === "PRICE_MENTION") && typeof val === "string") {
        const n = Number(val.replace(/[^\d.]/g, ""));
        val = Number.isFinite(n) && n > 0 ? Math.round(n) : null;
      }
      if (!attr || !ATTR.has(attr) || val == null || !y?.url) continue;
      const cand = {
        cid: String(cid),
        attr,
        value: val,
        grade: "MENTION",
        src: "youtube_mention",
        url: y.url,
        at: y.checked_at ?? now,
        quote: y.evidence ? String(y.evidence).slice(0, 140) : undefined,
      };
      if (!validateFacts([cand]).length) facts.push(cand);
    }
  }
}

// 사실 정제(lib/fact-refine.mjs): 다른 업장 페이지 섞임·범위가 좁은 금지·홍보 제목은 빼거나 바로잡고, 숙박형·성수기 한정 입퇴실 시각에는 범위를 붙인다.
// 뺀 값과 바꾼 값은 data/quality/refine-log.json에 이유와 함께 남긴다(병합 정책: 지운 값은 기록).
{
  const byCid = new Map();
  for (const f of facts) (byCid.get(f.cid) ?? byCid.set(f.cid, []).get(f.cid)).push(f);
  const campById = new Map(camps.map((c) => [String(c.id), c]));
  const refined = [], log = [];
  for (const [cid, list] of byCid) { const r = refineCampFacts(list, { id: cid, homepage: campById.get(cid)?.homepage ?? sites[cid]?.url ?? null }); for (const f of r.facts) refined.push(f); for (const x of r.log) log.push(x); }
  facts.length = 0; for (const f of refined) facts.push(f);
  const qd = join(root, "data/quality");
  mkdirSync(qd, { recursive: true });
  const count = (a) => log.filter((x) => x.action === a).length;
  writeFileSync(join(qd, "refine-log.json"), `${JSON.stringify({ generated_at: now, rule: "pipeline/lib/fact-refine.mjs", dropped: count("drop"), recoded: count("recode"), scoped: refined.filter((f) => f.scope).length, items: log }, null, 1)}\n`);
  console.log(`사실 정제: 뺌 ${count("drop")} · 바로잡음 ${count("recode")} · 범위 표시 ${refined.filter((f) => f.scope).length}`);
}

// 품질 검토 판정(data/quality/decisions.ndjson, docs/DATA_QUALITY_PROCESS.md): 원문을 대조해 확정한 값은 VERIFIED 사실로 넣는다.
// 형식이 틀린 판정은 발행을 막지 않고 경고만 남긴다(판정 파일은 여러 에이전트가 덧붙이므로).
{
  const p = join(root, "data/quality/decisions.ndjson");
  if (existsSync(p)) {
    const latest = new Map();
    for (const line of readFileSync(p, "utf8").split("\n")) { if (!line.trim()) continue; try { const x = JSON.parse(line); if (x.cid && x.attr) latest.set(`${x.cid}|${x.attr}`, x); } catch {} }
    let ok = 0;
    for (const x of latest.values()) {
      if (x.retract) continue;
      const f = { cid: String(x.cid), attr: x.attr, value: x.value, grade: "VERIFIED", src: "agent_review", url: x.url, at: x.at, quote: x.why, label: x.by };
      const e = validateFacts([f]);
      if (e.length) { console.log(`::warning title=검토 판정 형식 오류::${e[0]}`); continue; }
      facts.push(f); ok++;
    }
    console.log(`검토 판정 → 사실 ${ok}건`);
  }
}
const errs = validateFacts(facts);
if (errs.length) {
  console.error(`사실 검증 실패 ${errs.length}건:\n${errs.slice(0, 20).join("\n")}`);
  process.exit(1);
}

// 묶음별 파일: 캠핑장 id → 속성 → 등급 높은 순으로 정렬해 diff가 안정되게 한다.
const order = (a, b) => a.cid.localeCompare(b.cid, "en", { numeric: true }) || a.attr.localeCompare(b.attr) || GRADE_RANK[b.grade] - GRADE_RANK[a.grade] || String(a.value).localeCompare(String(b.value));
const clean = (f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null && v !== undefined));
// 고캠핑 등록값은 원천 URL·확인 시각이 캠핑장 기준표(gc_url·gc_at)와 같으므로 파일에서는 생략한다(용량 절반). SQLite·Postgres에는 채워 넣는다.
const regById = new Map(registry.map((r) => [r.cid, r]));
const slim = (f) => {
  const r = regById.get(f.cid);
  if (f.src !== "gocamping" || !r) return clean(f);
  const { url, at, ...rest } = f;
  return clean({ ...rest, url: url === r.gc_url ? undefined : url, at: at === r.gc_at ? undefined : at });
};
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const byGroup = new Map(Object.keys(DICTIONARY.groups).map((g) => [g, []]));
for (const f of facts) byGroup.get(ATTR.get(f.attr).group).push(f);
const files = {};
for (const [g, list] of byGroup) {
  if (!list.length) continue;
  list.sort(order);
  writeFileSync(join(outDir, `${g}.ndjson`), list.map((f) => JSON.stringify(slim(f))).join("\n") + "\n");
  files[`${g}.ndjson`] = list.length;
}
writeFileSync(join(outDir, "campgrounds.ndjson"), registry.map((r) => JSON.stringify(clean(r))).join("\n") + "\n");

// 속성별 커버리지
const cov = {};
for (const f of facts) {
  const x = (cov[f.attr] ??= { campgrounds: new Set(), grades: {} });
  x.campgrounds.add(f.cid);
  x.grades[f.grade] = (x.grades[f.grade] ?? 0) + 1;
}
const attributes = DICTIONARY.attributes.map((a) => ({ ...a, coverage: { campgrounds: cov[a.code]?.campgrounds.size ?? 0, by_grade: cov[a.code]?.grades ?? {} } }));
writeFileSync(join(outDir, "attributes.json"), `${JSON.stringify({ ...DICTIONARY, generated_at: now, attributes }, null, 1)}\n`);
const bySrc = {}, byGrade = {};
for (const f of facts) { bySrc[f.src] = (bySrc[f.src] ?? 0) + 1; byGrade[f.grade] = (byGrade[f.grade] ?? 0) + 1; }
writeFileSync(join(outDir, "manifest.json"), `${JSON.stringify({
  version: 1, generated_at: now, campgrounds: registry.length, facts: facts.length,
  row: "{cid, attr, value, grade, src, url?, at?, quote?, text?, n?, period?, label?, num?, count?} — src=gocamping에서 url·at이 없으면 campgrounds.ndjson의 gc_url·gc_at",
  files: { "campgrounds.ndjson": registry.length, ...files }, by_source: bySrc, by_grade: byGrade, sources: SOURCES,
  guide: "docs/FACT_STORE.md",
}, null, 1)}\n`);

console.log(`사실 ${facts.length}건 · 캠핑장 ${registry.length}곳 · 묶음 ${Object.keys(files).length}개`);
console.log("  등급", JSON.stringify(byGrade));
console.log("  원천", JSON.stringify(bySrc));
for (const [k, n] of Object.entries(files)) console.log(`  ${k.padEnd(22)} ${n}`);

if (process.argv.includes("--sqlite")) {
  const { writeSqlite } = await import("../lib/fact-sqlite.mjs");
  const dbPath = join(root, "pipeline/out/facts.sqlite");
  writeSqlite(dbPath, { registry, facts, attributes: DICTIONARY.attributes });
  console.log(`SQLite ${dbPath}`);
}
