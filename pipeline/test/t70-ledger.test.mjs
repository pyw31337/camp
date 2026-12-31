// t70 회귀 테스트: 원장 인덱스·이름 샤드·미해결 큐·반경 5km CCTV 샤드가 규격(lets.ledger_index.v1 / lets.missing_queue.v1)을 지키고,
// 렛츠 원장 실측(camp↔cctv 5km: 6,983곳)과 맞는지, 기존 캠핑장 데이터가 그대로인지 확인한다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { shardOf, searchText, campShard, gapId } from "../../scripts/build-camp-ledger.mjs";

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

test("반경 5km CCTV: 연결 캠핑장 6,983곳, 샤드 안 거리 ≤ 5km, 카메라 인덱스 유효", () => {
  const meta = read("data/nearby-cctv/index.json");
  const cameras = read("data/nearby-cctv/cameras.json");
  assert.equal(meta.linked_camps, 6983);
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
  for (const it of mq.items) {
    for (const f of ["id", "name", "entity_kind", "owner", "source_service", "context_url", "count", "status", "reason", "first_seen", "last_seen"]) assert.ok(it[f] !== undefined, f);
    assert.ok(ids.has(it.raw_id));
    assert.ok(!linkedIds.has(it.raw_id));
    assert.equal(it.id, gapId("camp", "cctv_camera", `${it.raw_id}|${it.name}`));
  }
  assert.equal(new Set(mq.items.map((x) => x.id)).size, mq.items.length);
});
