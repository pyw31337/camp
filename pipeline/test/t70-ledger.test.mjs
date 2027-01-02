// t70 회귀 테스트: 원장 인덱스·이름 샤드·미해결 큐·반경 5km CCTV 샤드가 규격(lets.ledger_index.v1 / lets.missing_queue.v1)을 지키고,
// 렛츠 원장 실측(camp↔cctv 5km: 2026-12-31 기준 6,983곳 이상)과 맞는지, 기존 캠핑장 데이터가 그대로인지 확인한다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { shardOf, searchText, campShard, assignQueueIds, GAP_REASONS } from "../../scripts/build-camp-ledger.mjs";

const PUB = new URL("../../camping-atlas/public/", import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, PUB), "utf8"));
const camps = read("explore/data/campgrounds.json");

test("ledger/index.json 은 lets.ledger_index.v1 형식", () => {
  const idx = read("ledger/index.json");
  assert.equal(idx.schema, "lets.ledger_index.v1");
  assert.equal(idx.owner, "camp");
  assert.match(idx.updated_at, /^\d{4}-\d{2}-\d{2}T/);
  const k = idx.kinds.camp_place;
  assert.equal(k.count, camps.length);
  assert.equal(k.buckets, 256);
  assert.equal(k.shard_template, "ledger/name-shards/place/{shard}.json");
  assert.equal(k.landing_template, "camp/place/{id}/");
});

test("이름 샤드 256개, 모든 캠핑장이 규격 해시 버킷에서 찾아진다", () => {
  for (let i = 0; i < 256; i++) assert.ok(existsSync(new URL(`ledger/name-shards/place/${i.toString(16).padStart(2, "0")}.json`, PUB)));
  for (const c of camps) {
    const key = searchText(c.name);
    if (!key) continue;
    const t = read(`ledger/name-shards/place/${shardOf(key)}.json`);
    assert.ok(t[key]?.some((x) => x.id === String(c.id)), `${c.id} ${c.name}`);
  }
  assert.equal(shardOf("국민기초생활 보장법"), "0a"); // 렛츠로 샤드 실측과 같은 버킷
});

test("반경 5km CCTV: 연결 캠핑장 6,983곳 이상, 샤드 안 거리 ≤ 5km, 카메라 인덱스 유효", () => {
  const meta = read("data/nearby-cctv/index.json");
  const cameras = read("data/nearby-cctv/cameras.json");
  // 렛츠 원장 실측 기준(2026-12-31: 6,983곳). 캠핑장은 늘기만 하므로(삭제·축소 없음) 연결 수는 기준 아래로 내려가지 않는다.
  // 정확한 수는 카탈로그가 커질 때마다 바뀌므로 원장 인덱스와 대조하고 기준 이상인지만 본다(2027-01-02 +6곳 동기화 → 6,989곳).
  assert.ok(meta.linked_camps >= 6983, `연결 캠핑장 ${meta.linked_camps}곳 < 기준 6,983곳`);
  const idx = read("ledger/index.json");
  const link = idx.links["camp-to-cctv"];
  assert.equal(link.camps_total, camps.length);
  assert.equal(link.linked_camps, meta.linked_camps);
  assert.equal(link.pairs, meta.pairs);
  assert.equal(link.radius_km, meta.radius_km);
  let linked = 0, pairs = 0;
  const linkedIds = new Set();
  for (const sh of meta.shards) {
    const s = read(`data/nearby-cctv/${sh}.json`);
    for (const [cid, list] of Object.entries(s.camps)) {
      assert.equal(campShard(cid), sh);
      assert.ok(list.length > 0);
      let prev = -1;
      for (const [ci, m] of list) {
        assert.ok(cameras[ci] && cameras[ci][0], `camera ${ci}`);
        assert.ok(m <= 5000 && m >= prev);
        prev = m;
      }
      linked++; pairs += list.length; linkedIds.add(cid);
    }
  }
  assert.equal(linked, meta.linked_camps);
  assert.equal(pairs, meta.pairs);
  const mq = read("data/missing-queue.json");
  assert.equal(mq.schema, "lets.missing_queue.v1");
  assert.equal(mq.service, "camp");
  // 연결 + 미연결 = 전체 (삭제 없음)
  assert.equal(linked + mq.items.length, camps.length);
  const ids = new Set(camps.map((c) => String(c.id)));
  const queueNames = new Map();
  for (const it of mq.items) queueNames.set(searchText(it.name), (queueNames.get(searchText(it.name)) || 0) + 1);
  for (const it of mq.items) {
    for (const f of ["id", "name", "entity_kind", "owner", "source_service", "context_url", "count", "status", "reason", "first_seen", "last_seen"]) assert.ok(it[f] !== undefined, f);
    assert.ok(ids.has(it.raw_id));
    assert.ok(!linkedIds.has(it.raw_id));
    assert.ok(["not_found", "ambiguous", "stale", "invalid"].includes(it.reason), "reason: " + it.reason);
    assert.ok(GAP_REASONS.includes(it.reason));
    const dup = queueNames.get(searchText(it.name)) > 1;
    assert.equal(it.ext.id_basis, dup ? "camp_id|name" : "name");
    const basis = searchText(dup ? it.raw_id + "|" + it.name : it.name);
    const expected = createHash("sha1").update("camp|" + it.entity_kind + "|" + basis, "utf8").digest("hex").slice(0, 12);
    assert.equal(it.id, expected);
  }
  assert.equal(new Set(mq.items.map((x) => x.id)).size, mq.items.length);
});

test("미해결 큐: 규격 밖 reason은 ext로 옮기고, 중복 이름에만 camp_id를 붙인다", () => {
  const base = { entity_kind: "cctv_camera", source_service: "camp" };
  const out = assignQueueIds([
    { ...base, name: "테스트  캠프", raw_id: "1", reason: "owner_shard_unavailable", ext: { camp_id: "1" } },
    { ...base, name: "같은이름", raw_id: "2", reason: "not_found", ext: { camp_id: "2" } },
    { ...base, name: "같은이름", raw_id: "3", reason: "ambiguous", ext: { camp_id: "3" } },
    { ...base, name: "오래된 연결", raw_id: "4", reason: "stale", ext: { camp_id: "4" } },
    { ...base, name: "잘못된 연결", raw_id: "5", reason: "invalid", ext: { camp_id: "5" } },
  ]);
  const sha = (v) => createHash("sha1").update(v, "utf8").digest("hex").slice(0, 12);
  assert.deepEqual(out.map((x) => x.reason), ["not_found", "not_found", "ambiguous", "stale", "invalid"]);
  assert.equal(out[0].ext.original_reason, "owner_shard_unavailable");
  assert.equal(out[1].ext.original_reason, undefined);
  assert.equal(out[0].id, sha("camp|cctv_camera|테스트 캠프"));
  assert.equal(out[1].id, sha("camp|cctv_camera|2|같은이름"));
  assert.equal(out[2].id, sha("camp|cctv_camera|3|같은이름"));
  assert.deepEqual(out.map((x) => x.ext.id_basis), ["name", "camp_id|name", "camp_id|name", "name", "name"]);
  assert.equal(new Set(out.map((x) => x.id)).size, out.length);
  assert.deepEqual(assignQueueIds(out), out);
});
