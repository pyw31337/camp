import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { keepGeneratedAtIfUnchanged, sameIgnoringGeneratedAt, withoutGeneratedAt } from "../lib/generated-at.mjs";

const PROFILES = fileURLToPath(new URL("../scripts/build-campground-profiles.mjs", import.meta.url));
const SPEC = fileURLToPath(new URL("../scripts/build-spec-sheet.mjs", import.meta.url));
const REVERT = fileURLToPath(new URL("../scripts/revert-timestamp-only.mjs", import.meta.url));
const INCREMENTAL_SH = fileURLToPath(new URL("../scripts/publish-incremental.sh", import.meta.url));
const D = ["camping-atlas", "public", "explore", "data"];

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const runBuilder = (script, dataDir) => execFileSync(process.execPath, [script], { env: { ...process.env, EXPLORE_DIR: dataDir }, encoding: "utf8", stdio: "pipe" });

// ── lib ──────────────────────────────────────────────────────────────
test("generated_at만 무시하고 깊은 비교를 한다(중첩 포함)", () => {
  const a = { id: 1, generated_at: "t1", nested: { generated_at: "t1", v: 2 }, list: [{ generated_at: "t1", x: 1 }] };
  const b = { id: 1, generated_at: "t2", nested: { generated_at: "t9", v: 2 }, list: [{ generated_at: "t3", x: 1 }] };
  assert.equal(sameIgnoringGeneratedAt(a, b), true);
  assert.deepEqual(withoutGeneratedAt(a), { id: 1, nested: { v: 2 }, list: [{ x: 1 }] });
  assert.equal(sameIgnoringGeneratedAt(a, { ...b, id: 2 }), false);
  assert.equal(a.generated_at, "t1"); // 원본 불변
});
test("내용이 같으면 이전 시각을 유지하고, 다르면 새 시각을 남긴다", () => {
  const prev = { id: 1, generated_at: "2026-01-01T00:00:00.000Z", v: 1 };
  const same = { id: 1, generated_at: "2026-12-30T00:00:00.000Z", v: 1 };
  assert.equal(keepGeneratedAtIfUnchanged(prev, same), true);
  assert.equal(same.generated_at, "2026-01-01T00:00:00.000Z");
  const changed = { id: 1, generated_at: "2026-12-30T00:00:00.000Z", v: 2 };
  assert.equal(keepGeneratedAtIfUnchanged(prev, changed), false);
  assert.equal(changed.generated_at, "2026-12-30T00:00:00.000Z");
  assert.equal(keepGeneratedAtIfUnchanged(undefined, { id: 1, generated_at: "x" }), false);
  assert.equal(keepGeneratedAtIfUnchanged({ id: 1 }, { id: 1, generated_at: "x" }), false); // 이전에 시각이 없으면 유지할 값이 없다
});

// ── build-campground-profiles.mjs ───────────────────────────────────
const camp = {
  id: "1", name: "타임스탬프캠핑장", gc_url: "https://www.gocamping.or.kr/x", modified_at: "2026-10-14",
  kinds: [["AUTO_PITCH", 30]], amenities: ["전기", "온수"], env: ["계곡"], pets: "가능", fire: "개별",
  seasons: ["봄", "여름", "가을", "겨울"], toilets: 4, showers: 4, booking: { channels: [{ kind: "online", platform_name: "캠핏" }] },
  field_conditions: { status: "CONFIRMED", power: { available: true } },
};
function profileFixture() {
  const root = mkdtempSync(join(tmpdir(), "genat-profile-"));
  const dataDir = join(root, ...D);
  mkdirSync(join(dataDir, "camps"), { recursive: true });
  mkdirSync(join(root, "pipeline", "registry"), { recursive: true });
  writeFileSync(join(dataDir, "campgrounds.json"), JSON.stringify([camp]));
  writeFileSync(join(dataDir, "camps", "1.json"), JSON.stringify({ id: "1" }));
  writeFileSync(join(dataDir, "meta.json"), "{}");
  return { root, dataDir };
}
test("build-campground-profiles: 같은 입력으로 두 번 돌려도 camps·campgrounds·meta를 다시 쓰지 않는다", () => {
  const { root, dataDir } = profileFixture();
  try {
    runBuilder(PROFILES, dataDir);
    const campPath = join(dataDir, "camps", "1.json"), campsPath = join(dataDir, "campgrounds.json"), metaPath = join(dataDir, "meta.json");
    const snap = () => ({ camp: readFileSync(campPath, "utf8"), camps: readFileSync(campsPath, "utf8"), meta: readFileSync(metaPath, "utf8"), mtime: statSync(campPath).mtimeMs });
    const first = snap();
    const firstStamp = JSON.parse(first.camp).profile.generated_at;
    assert.ok(firstStamp);
    sleep(30);
    runBuilder(PROFILES, dataDir);
    const second = snap();
    assert.equal(second.camp, first.camp); // generated_at 포함 바이트 동일
    assert.equal(second.mtime, first.mtime); // 파일을 다시 쓰지 않음
    assert.equal(second.camps, first.camps);
    assert.equal(second.meta, first.meta);
    // 실제 내용이 바뀌면 다시 쓰고 새 시각으로 갱신한다
    const changed = { ...camp, fire: "불가" };
    writeFileSync(campsPath, JSON.stringify([changed]));
    sleep(30);
    runBuilder(PROFILES, dataDir);
    const third = JSON.parse(readFileSync(campPath, "utf8")).profile;
    assert.notEqual(third.generated_at, firstStamp);
    assert.ok(Date.parse(third.generated_at) > Date.parse(firstStamp));
    assert.notEqual(readFileSync(campPath, "utf8"), first.camp);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// ── build-spec-sheet.mjs ────────────────────────────────────────────
function specFixture() {
  const root = mkdtempSync(join(tmpdir(), "genat-spec-"));
  const dataDir = join(root, ...D);
  mkdirSync(join(dataDir, "camps"), { recursive: true });
  mkdirSync(join(root, "pipeline", "registry"), { recursive: true });
  writeFileSync(join(dataDir, "campgrounds.json"), JSON.stringify([{ id: "999001", name: "스펙캠핑장", sigungu: "홍천군", sido: "강원특별자치도" }]));
  writeFileSync(join(dataDir, "camps", "999001.json"), JSON.stringify({ intro: "입실 14:00, 퇴실 12:00.", reviews: [] }));
  writeFileSync(join(dataDir, "meta.json"), "{}");
  return { root, dataDir };
}
test("build-spec-sheet: 같은 입력으로 두 번 돌려도 spec의 generated_at을 유지하고 파일을 다시 쓰지 않는다", () => {
  const { root, dataDir } = specFixture();
  try {
    runBuilder(SPEC, dataDir);
    const campPath = join(dataDir, "camps", "999001.json"), metaPath = join(dataDir, "meta.json");
    const snap = () => ({ camp: readFileSync(campPath, "utf8"), meta: readFileSync(metaPath, "utf8"), mtime: statSync(campPath).mtimeMs });
    const first = snap();
    const firstSpec = JSON.parse(first.camp).spec;
    assert.ok(firstSpec && firstSpec.generated_at);
    assert.ok(firstSpec.fields.CHECKIN_TIME, "fixture의 intro에서 입실 시각을 뽑아야 한다");
    sleep(30);
    runBuilder(SPEC, dataDir);
    const second = snap();
    assert.equal(second.camp, first.camp);
    assert.equal(second.mtime, first.mtime);
    assert.equal(second.meta, first.meta);
    // 내용이 바뀌면 새 시각으로 다시 쓴다
    writeFileSync(campPath, JSON.stringify({ intro: "입실 15:00, 퇴실 11:00.", reviews: [] }));
    sleep(30);
    runBuilder(SPEC, dataDir);
    const third = JSON.parse(readFileSync(campPath, "utf8")).spec;
    assert.notEqual(third.generated_at, firstSpec.generated_at);
    assert.equal(third.fields.CHECKIN_TIME.values[0].value, "15:00부터");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// ── revert-timestamp-only.mjs (증분 발행 안전망) ─────────────────────
test("안전망: generated_at만 바뀐 JSON은 HEAD로 되돌리고, 내용이 바뀐 파일은 남긴다", () => {
  const root = mkdtempSync(join(tmpdir(), "genat-revert-"));
  try {
    const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8" });
    const dir = join(root, ...D, "camps");
    mkdirSync(dir, { recursive: true });
    const files = {
      "stamp-only.json": { id: "1", generated_at: "2026-01-01T00:00:00Z", v: 1 },
      "real-change.json": { id: "2", generated_at: "2026-01-01T00:00:00Z", v: 1 },
      "nested-stamp.json": { id: "3", spec: { generated_at: "2026-01-01T00:00:00Z", v: 1 } },
    };
    for (const [name, obj] of Object.entries(files)) writeFileSync(join(dir, name), JSON.stringify(obj));
    git("init", "-q"); git("config", "user.email", "t@example.com"); git("config", "user.name", "t");
    git("add", "-A"); git("commit", "-q", "-m", "base");
    writeFileSync(join(dir, "stamp-only.json"), JSON.stringify({ ...files["stamp-only.json"], generated_at: "2026-12-30T00:00:00Z" }));
    writeFileSync(join(dir, "real-change.json"), JSON.stringify({ ...files["real-change.json"], generated_at: "2026-12-30T00:00:00Z", v: 2 }));
    writeFileSync(join(dir, "nested-stamp.json"), JSON.stringify({ id: "3", spec: { generated_at: "2026-12-30T00:00:00Z", v: 1 } }));
    execFileSync(process.execPath, [REVERT, root, "camping-atlas/public/explore"], { encoding: "utf8" });
    assert.deepEqual(JSON.parse(readFileSync(join(dir, "stamp-only.json"), "utf8")), files["stamp-only.json"]);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, "nested-stamp.json"), "utf8")), files["nested-stamp.json"]);
    assert.equal(JSON.parse(readFileSync(join(dir, "real-change.json"), "utf8")).v, 2);
    const status = git("status", "--porcelain").trim().split("\n").filter(Boolean).map((l) => l.trim());
    assert.deepEqual(status, ["M camping-atlas/public/explore/data/camps/real-change.json"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test("publish-incremental.sh는 git add 전에 안전망을 먼저 실행한다", () => {
  const sh = readFileSync(INCREMENTAL_SH, "utf8");
  const guard = sh.indexOf("revert-timestamp-only.mjs");
  const add = sh.indexOf("git add camping-atlas/public/explore");
  assert.ok(guard > 0 && add > 0 && guard < add, "revert-timestamp-only.mjs가 git add보다 앞에 있어야 한다");
});
