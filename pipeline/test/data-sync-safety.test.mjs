// 2026-10-21 run 39501816566 회귀 방지: 사진 백필 프로필이 기존 사진을 지우거나 요금 단계를 꺼서 커버리지를 떨어뜨리지 않는다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compareManifests, lostFiles } from "../../.github/scripts/media-guard.mjs";

const wf = readFileSync(new URL("../../.github/workflows/data-sync.yml", import.meta.url), "utf8");
const profile = (name) => {
  const m = wf.match(new RegExp(`\\n\\s*${name}\\)\\n(?:\\s*#.*\\n)*\\s*(.+);;`));
  assert.ok(m, `profile ${name} not found`);
  return Object.fromEntries(m[1].split(";").map((x) => x.trim().split("=")).filter((x) => x.length === 2));
};

test("모든 정기 프로필은 기존 사진을 줄이지 않는다", () => {
  for (const p of ["media-backfill", "tour-enrichment", "free-audit", "verify"]) assert.equal(profile(p).max_stored_per_camp, "0", p);
});

test("media-backfill은 요금·상품 단계를 캐시로 이어받는다", () => {
  assert.equal(profile("media-backfill").collect_tour, "true");
});

test("media 브랜치 푸시는 데이터 발행 성공 뒤, 사진 감소 검사와 함께", () => {
  const pub = wf.indexOf("id: publish-data");
  const media = wf.indexOf("- name: Publish the media branch");
  assert.ok(pub > 0 && media > pub, "media publish must come after data publish");
  const step = wf.slice(media, wf.indexOf("\n      - name:", media + 10));
  assert.match(step, /steps\.publish-data\.outcome == 'success'/);
  assert.match(step, /media-guard\.mjs/);
  assert.ok(step.indexOf("media-guard") < step.indexOf("git push --force"));
});

test("sync-images는 IMAGE_ALLOW_SHRINK 없이는 정리하지 않는다", () => {
  const src = readFileSync(new URL("../scripts/sync-images.mjs", import.meta.url), "utf8");
  assert.match(src, /STORED_CAP = ALLOW_SHRINK \? MAX_STORED_PER_CAMP : 0/);
  assert.doesNotMatch(src, /limitManifestPerCamp\([^)]*MAX_STORED_PER_CAMP\)/);
});

test("media guard는 사진 감소를 잡는다", () => {
  const e = (n) => ({ thumb: `t${n}`, large: `l${n}` });
  const prev = { camps: { a: [e(1), e(2), e(3)], b: [e(4)] } };
  assert.equal(compareManifests(prev, { camps: { a: [e(1), e(2), e(3), e(5)], b: [e(4)] } }).lostPhotos, 0);
  assert.equal(compareManifests(prev, { camps: { a: [e(1)], b: [e(4)] } }).lostPhotos, 2);
});

test("media guard는 매니페스트 밖 사진 파일이 사라지는 것도 잡는다(2026-10-24)", () => {
  assert.deepEqual(lostFiles(["camps/10/a-t.webp", "camps/10/b-t.webp", "manifest.json"], ["camps/10/a-t.webp"]), ["camps/10/b-t.webp"]);
  assert.deepEqual(lostFiles(["camps/10/a-t.webp"], ["camps/10/a-t.webp", "camps/11/c-t.webp"]), []);
  for (const f of ["data-sync.yml", "card-photos.yml"]) {
    const y = readFileSync(new URL(`../../.github/workflows/${f}`, import.meta.url), "utf8");
    assert.match(y, /media-guard\.mjs"[^\n]*media-prev-files\.txt[^\n]*media-next-files\.txt/, f);
  }
});

test("media 브랜치가 멈춰도 전체 동기화를 붙잡지 않는다", () => {
  const wf = readFileSync(new URL("../../.github/workflows/data-sync.yml", import.meta.url), "utf8");
  assert.match(wf, /MEDIA_FETCH_TIMEOUT_SECONDS/);
  assert.match(wf, /timeout --foreground "\$MEDIA_FETCH_TIMEOUT" git ls-remote/);
  assert.match(wf, /timeout --foreground "\$MEDIA_FETCH_TIMEOUT"/);
  assert.match(wf, /timeout --foreground 300 bash \.github\/scripts\/media-r2\.sh pull/);
});

test("발행 직전 release gate가 카탈로그 구조를 검사한다", () => {
  const wf = readFileSync(new URL("../../.github/workflows/data-sync.yml", import.meta.url), "utf8");
  assert.match(wf, /node pipeline\/scripts\/release-gate\.mjs/);
});

test("sync-images는 매니페스트 밖 사진 파일을 IMAGE_ALLOW_SHRINK 없이 지우지 않는다", () => {
  const src = readFileSync(new URL("../scripts/sync-images.mjs", import.meta.url), "utf8");
  assert.match(src, /if \(ALLOW_SHRINK\) for \(const f of orphans\)/);
});

test("브라우저 CI는 Playwright 부동 버전을 설치하지 않는다", () => {
  const y = readFileSync(new URL("../../.github/workflows/web-quality.yml", import.meta.url), "utf8");
  assert.match(y, /npm i --no-save --ignore-scripts playwright@1\.56\.1/);
  assert.doesNotMatch(y, /npm i playwright@1(?![.\d])/);
});

test("Pages 배포는 오래된 대기 작업을 취소해 updating_pages 교착을 피한다", () => {
  const y = readFileSync(new URL("../../.github/workflows/deploy-pages.yml", import.meta.url), "utf8");
  assert.match(y, /group: github-pages/);
  assert.match(y, /cancel-in-progress:\s*true/);
});

test("media guard는 R2 장애로 빠진 사진 정보를 직전 매니페스트에서 되살린다", async () => {
  const { restoreMissingPhotos } = await import("../../.github/scripts/media-guard.mjs");
  const e = (n) => ({ thumb: `t${n}`, large: `l${n}`, src_url: `s${n}` });
  const prev = { camps: { a: [e(1), e(2), e(3)], b: [e(4)] } };
  const next = { camps: { a: [e(2), e(3)], b: [e(4)], c: [] } };
  const restored = restoreMissingPhotos(prev, next);
  assert.equal(restored, 1, "사라진 사진 1장을 되살린다");
  assert.deepEqual(next.camps.a.map((x) => x.thumb), ["t1", "t2", "t3"]);
  assert.deepEqual(next.camps.c, [], "새 캠핑장은 건드리지 않는다");
});

test("media guard는 캠핑장이 통째로 빠지면 되살리지 않는다", async () => {
  const { restoreMissingPhotos } = await import("../../.github/scripts/media-guard.mjs");
  const e = (n) => ({ thumb: `t${n}`, large: `l${n}` });
  const prev = { camps: { a: [e(1)], gone: [e(9)] } };
  const next = { camps: { a: [e(1)] } };
  assert.equal(restoreMissingPhotos(prev, next), 0);
});
