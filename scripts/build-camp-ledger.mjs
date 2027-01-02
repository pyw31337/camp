#!/usr/bin/env node
// 렛츠 전 서비스 원장 연계 규격 v2 (pyw31337/all docs/ledger-link-contract.md) — 렛츠캠핑 원장 발행.
//  1) camping-atlas/public/ledger/index.json            원장 메타 인덱스 (lets.ledger_index.v1)
//  2) camping-atlas/public/ledger/name-shards/place/*.json  256버킷 이름→ID 샤드 (lets-entity.js shardOf와 동일 해시)
//  3) camping-atlas/public/data/missing-queue.json      렛츠뷰 CCTV와 연결되지 않은 캠핑장 (lets.missing_queue.v1)
//  4) camping-atlas/public/data/nearby-cctv/{hh}.json   캠핑장 반경 5km 렛츠뷰 CCTV (상세 화면용, 256샤드)
// 사용: node scripts/build-camp-ledger.mjs [--cctv <boot.json 경로 또는 URL>]
//       node scripts/build-camp-ledger.mjs --migrate-queue   (기존 미해결 큐만 규격 id·reason으로 정리)
// 기존 데이터는 읽기만 한다. 원본 campgrounds.json은 바꾸지 않는다.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUB = path.join(root, "camping-atlas/public");
const SITE = "https://pyw31337.github.io/";
const RADIUS_KM = 5;

export function searchText(value) {
  const s = String(value ?? "").normalize("NFKC").toLowerCase().trim();
  return s === "" ? "" : s.replace(/\s+/g, " ");
}
export function shardOf(value) {
  const s = searchText(value);
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.codePointAt(0)) % 256;
  return h.toString(16).padStart(2, "0");
}
export function gapId(service, kind, name) {
  return createHash("sha1").update(`${service}|${kind}|${searchText(name)}`, "utf8").digest("hex").slice(0, 12);
}
export const GAP_REASONS = ["not_found", "ambiguous", "stale", "invalid"];
// 규격 밖의 reason은 ext.original_reason으로 옮기고 not_found로 맞춘다.
export function normalizeReason(reason, ext = {}) {
  if (GAP_REASONS.includes(reason)) return { reason, ext: { ...ext } };
  const next = { ...ext };
  if (reason !== undefined && reason !== null) next.original_reason = reason;
  return { reason: "not_found", ext: next };
}
// 기본 id는 규격의 sha1(service|kind|정규화 이름). 큐 안에서 정규화 이름이 겹칠 때만 camp_id를 붙여 구분한다.
export function assignQueueIds(items) {
  const keyOf = (it) => JSON.stringify([it.source_service || "camp", it.entity_kind, searchText(it.name)]);
  const counts = new Map();
  for (const it of items) counts.set(keyOf(it), (counts.get(keyOf(it)) || 0) + 1);
  return items.map((it) => {
    const dup = counts.get(keyOf(it)) > 1;
    const { reason, ext } = normalizeReason(it.reason, it.ext || {});
    ext.id_basis = dup ? "camp_id|name" : "name";
    const campId = String(it.ext?.camp_id ?? it.raw_id ?? "");
    const basis = dup ? campId + "|" + it.name : it.name;
    return { ...it, id: gapId(it.source_service || "camp", it.entity_kind, basis), reason, ext };
  });
}

// 캠핑장 ID → 샤드: 숫자 ID는 끝 2자리(00~99), 그 밖의 ID(pilot-…, hangang-…)는 이름 해시와 같은 규칙.
export function campShard(id) {
  const s = String(id);
  return /^\d+$/.test(s) ? s.slice(-2).padStart(2, "0") : shardOf(s);
}
function hav(a, b, c, d) {
  const R = 6371.0088, p1 = (a * Math.PI) / 180, p2 = (c * Math.PI) / 180;
  const dp = p2 - p1, dl = ((d - b) * Math.PI) / 180;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const writeJson = (file, doc, pretty = true) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(doc, null, pretty ? 1 : 0) + (pretty ? "\n" : ""));
};
// 갱신 시각(updated_at·last_seen·cctv_generated_at)만 달라진 문서는 다시 쓰지 않는다.
// 데이터 봇이 착지할 때마다 원장을 재생성해도 실제 내용이 바뀐 파일만 커밋된다.
const STAMP_KEYS = new Set(["updated_at", "last_seen", "cctv_generated_at"]);
const withoutStamps = (value) => {
  if (Array.isArray(value)) return value.map(withoutStamps);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) if (!STAMP_KEYS.has(k)) out[k] = withoutStamps(v);
    return out;
  }
  return value;
};
const sameIgnoringStamps = (a, b) => isDeepStrictEqual(withoutStamps(a), withoutStamps(b));
const writeJsonIfChanged = (file, doc, pretty = true) => {
  if (existsSync(file)) {
    try {
      const prev = JSON.parse(readFileSync(file, "utf8"));
      if (sameIgnoringStamps(prev, doc)) return false;
    } catch { /* 깨진 파일은 새로 쓴다 */ }
  }
  writeJson(file, doc, pretty);
  return true;
};
const kstNow = () => {
  const d = new Date(Date.now() + 9 * 3600e3);
  return d.toISOString().slice(0, 19) + "+09:00";
};

async function loadCctv(arg) {
  const src = arg || `${SITE}cctv/data/boot.json`;
  if (/^https?:/.test(src)) {
    let lastErr;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`CCTV boot.json HTTP ${res.status}`);
        return await res.json();
      } catch (e) {
        lastErr = e;
        if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 2000));
      }
    }
    throw lastErr;
  }
  return JSON.parse(readFileSync(src, "utf8"));
}

async function main() {
  if (process.argv.includes("--migrate-queue")) {
    const file = path.join(PUB, "data/missing-queue.json");
    const doc = JSON.parse(readFileSync(file, "utf8"));
    writeJson(file, { ...doc, updated_at: kstNow(), items: assignQueueIds(doc.items) });
    console.log(JSON.stringify({ missing: doc.items.length }));
    return;
  }
  const ai = process.argv.indexOf("--cctv");
  const camps = JSON.parse(readFileSync(path.join(PUB, "explore/data/campgrounds.json"), "utf8"));
  const boot = await loadCctv(ai > 0 ? process.argv[ai + 1] : null);
  const rows = boot.rows, sources = boot.sources || [];
  const now = kstNow(), today = now.slice(0, 10);

  // ---- 이름 샤드
  const buckets = Array.from({ length: 256 }, () => ({}));
  let indexedKeys = 0;
  for (const c of camps) {
    const key = searchText(c.name);
    if (!key) continue;
    const b = buckets[parseInt(shardOf(key), 16)];
    const hint = [c.sido, c.sigungu].filter(Boolean).join(" ");
    (b[key] ||= []).push({ id: String(c.id), label: c.name, ...(hint ? { hint } : {}) });
  }
  const shardDir = path.join(PUB, "ledger/name-shards/place");
  mkdirSync(shardDir, { recursive: true });
  for (let i = 0; i < 256; i++) {
    const b = buckets[i];
    for (const k of Object.keys(b)) b[k].sort((x, y) => x.id.localeCompare(y.id, "en", { numeric: true }));
    indexedKeys += Object.keys(b).length;
    const sorted = Object.fromEntries(Object.keys(b).sort().map((k) => [k, b[k]]));
    writeFileSync(path.join(shardDir, `${i.toString(16).padStart(2, "0")}.json`), JSON.stringify(sorted));
  }

  // ---- 반경 5km CCTV (lets/scripts/data_ledger/ledger.py 의 camp↔cctv(5km)와 같은 거리 기준)
  const cell = (RADIUS_KM / 111) * 1.5;
  const grid = new Map();
  rows.forEach((r, i) => {
    if (typeof r[2] === "number" && r[2]) {
      const k = `${Math.trunc(r[2] / cell)},${Math.trunc(r[3] / cell)}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    }
  });
  const pairs = new Map();
  for (const c of camps) {
    if (!(c.lat && c.lng)) continue;
    const cx = Math.trunc(c.lat / cell), cy = Math.trunc(c.lng / cell);
    const list = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      for (const i of grid.get(`${cx + dx},${cy + dy}`) || []) {
        const d = hav(c.lat, c.lng, rows[i][2], rows[i][3]);
        if (d <= RADIUS_KM) list.push([i, Math.round(d * 1000)]);
      }
    }
    if (list.length) pairs.set(String(c.id), list.sort((a, b) => a[1] - b[1] || a[0] - b[0]));
  }
  const used = [...new Set([...pairs.values()].flat().map(([i]) => i))].sort((a, b) => a - b);
  const camIdx = new Map(used.map((i, k) => [i, k]));
  const cameras = used.map((i) => [rows[i][0], rows[i][1] || "", Math.round(rows[i][2] * 1e5) / 1e5, Math.round(rows[i][3] * 1e5) / 1e5, sources[rows[i][4]] || ""]);
  const nearDir = path.join(PUB, "data/nearby-cctv");
  mkdirSync(nearDir, { recursive: true });
  const nearShards = new Map();
  for (const [cid, list] of pairs) {
    const sh = campShard(cid);
    if (!nearShards.has(sh)) nearShards.set(sh, {});
    nearShards.get(sh)[cid] = list.map(([i, m]) => [camIdx.get(i), m]);
  }
  // 카메라 목록은 한 파일에만 둔다(샤드마다 복사하면 수백 MB가 된다).
  writeFileSync(path.join(nearDir, "cameras.json"), JSON.stringify(cameras));
  const shardNames = [];
  for (let i = 0; i < 256; i++) {
    const sh = i.toString(16).padStart(2, "0");
    const f = path.join(nearDir, `${sh}.json`);
    if (!nearShards.has(sh)) { if (existsSync(f)) rmSync(f); continue; }
    shardNames.push(sh);
    writeFileSync(f, JSON.stringify({ camps: nearShards.get(sh) }));
  }
  const pairCount = [...pairs.values()].reduce((a, v) => a + v.length, 0);
  writeJsonIfChanged(path.join(nearDir, "index.json"), {
    schema: "camp.nearby_cctv.v1",
    radius_km: RADIUS_KM,
    updated_at: now,
    cctv_source: `${SITE}cctv/data/boot.json`,
    cctv_generated_at: boot.gen || null,
    shard_rule: "숫자 ID는 끝 2자리, 그 밖은 shardOf(id)",
    shards: shardNames,
    linked_camps: pairs.size,
    pairs: pairCount,
    cameras: cameras.length,
  });

  // ---- 원장 인덱스
  writeJsonIfChanged(path.join(PUB, "ledger/index.json"), {
    schema: "lets.ledger_index.v1",
    owner: "camp",
    updated_at: now,
    hash_rule: "NFKC -> lowercase -> collapse whitespace; h = (h * 31 + codePoint) % 256; 2-digit lowercase hex",
    kinds: {
      camp_place: {
        count: camps.length,
        indexed_keys: indexedKeys,
        buckets: 256,
        shard_template: "ledger/name-shards/place/{shard}.json",
        landing_template: "camp/place/{id}/",
        fallback_url: "camp/",
      },
    },
    links: {
      "camp-to-cctv": {
        target_owner: "cctv",
        target_kind: "cctv_camera",
        radius_km: RADIUS_KM,
        camps_total: camps.length,
        linked_camps: pairs.size,
        pairs: pairCount,
        data_template: "data/nearby-cctv/{shard}.json",
        landing_template: "cctv/?cctv={id}",
      },
    },
  });

  // ---- 미해결 큐: 반경 5km 안에 렛츠뷰 CCTV가 없는 캠핑장
  const mqFile = path.join(PUB, "data/missing-queue.json");
  const prev = existsSync(mqFile) ? JSON.parse(readFileSync(mqFile, "utf8")) : { items: [] };
  // id가 이름 변경·중복 여부로 바뀌어도 같은 캠핑장의 기존 기록을 이어 받는다.
  const prevByCamp = new Map((prev.items || []).map((x) => [String(x.ext?.camp_id ?? x.raw_id ?? ""), x]));
  const items = [];
  for (const c of camps) {
    const cid = String(c.id);
    if (pairs.has(cid)) continue;
    const old = prevByCamp.get(cid);
    const noCoord = !(c.lat && c.lng);
    items.push({
      id: null,
      name: c.name,
      entity_kind: "cctv_camera",
      owner: "cctv",
      source_service: "camp",
      context_url: `${SITE}camp/place/${encodeURIComponent(cid)}/`,
      context_snippet: [c.sido, c.sigungu].filter(Boolean).join(" ") + (noCoord ? " · 좌표 없음" : ` · 반경 ${RADIUS_KM}km 안 CCTV 없음`),
      count: old?.count ?? 1,
      status: "open",
      reason: "not_found",
      first_seen: old?.first_seen ?? today,
      last_seen: today,
      raw_id: cid,
      ext: { ...(old?.ext || {}), edge: "camp-to-cctv", camp_id: cid, cause: noCoord ? "no_coordinates" : "no_cctv_within_radius", radius_km: RADIUS_KM },
    });
  }
  items.sort((a, b) => a.raw_id.localeCompare(b.raw_id, "en", { numeric: true }));
  items.splice(0, items.length, ...assignQueueIds(items));
  writeJsonIfChanged(mqFile, { ...prev, schema: "lets.missing_queue.v1", service: "camp", updated_at: now, items });
  console.log(JSON.stringify({ camps: camps.length, indexed_keys: indexedKeys, linked_camps: pairs.size, pairs: pairCount, cameras: cameras.length, missing: items.length }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
