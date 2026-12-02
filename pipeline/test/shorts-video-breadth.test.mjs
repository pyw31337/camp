import { test } from "node:test";
import assert from "node:assert/strict";
import { brandStemOf, embeddedYoutubeFromDocs, pickShortsDue, videoQueries, videosFromVclip } from "../lib/shorts-search.mjs";

test("brandStemOf: 복합 브랜드명에서 지역명과 결합해 검색할 접두 어근을 추출한다", () => {
  assert.equal(brandStemOf("범바위포레스트"), "범바위");
  assert.equal(brandStemOf("명학산캠핑장"), null);
});

test("videoQueries 및 videosFromVclip: 범바위포레스트 등 복합 브랜드명 검색 폭과 지역·캠핑 맥락 매칭", () => {
  const camp = { id: "loc-872363c1", name: "범바위포레스트", address: { sido: "경기도", sigungu: "김포시" } };
  const qs = videoQueries(camp).map((x) => x.q);
  assert.ok(qs.includes("범바위포레스트"));
  assert.ok(qs.includes("김포 범바위포레스트 캠핑장"));
  assert.ok(qs.includes("김포 범바위 캠핑장"));
  assert.ok(qs.includes("범바위 캠핑장"));

  const found = videosFromVclip(camp, [
    { title: "김포 범바위 캠핑장 가족 캠핑 브이로그", url: "https://www.youtube.com/watch?v=AAA11111111" },
    { title: "김포 범바위포레스트 캠핑장 솔직 후기", url: "https://www.youtube.com/watch?v=BBB22222222" },
    { title: "양평 범바위 캠핑장 당일치기", url: "https://www.youtube.com/watch?v=CCC33333333" },
    { title: "김포 범바위 산행 등산코스", url: "https://www.youtube.com/watch?v=DDD44444444" },
  ]);
  const ids = found.videos.map((v) => v.yt);
  assert.deepEqual(ids, ["AAA11111111", "BBB22222222"]);
});

test("embeddedYoutubeFromDocs: 후기·웹문서 본문과 스니펫의 유튜브 링크 추출", () => {
  const detail = {
    name: "범바위포레스트",
    reviews: [{ title: "가을 캠핑", url: "https://blog.naver.com/a/1", snippet: "영상 보기 https://youtu.be/EEE55555555", src: "테스터", date: "2026-11-01" }],
    web: [{ title: "김포 범바위포레스트 A6 후기", url: "https://blog.naver.com/b/2", snippet: "https://www.youtube.com/watch?v=xH75XbvMnTg #김포캠핑장", src: "수짱이", date: "2026-11-10" }],
  };
  const out = embeddedYoutubeFromDocs(detail, { exclude: ["EEE55555555"] });
  assert.equal(out.length, 1);
  assert.equal(out[0].yt, "xH75XbvMnTg");
  assert.equal(out[0].via, "review_link");
});

test("pickShortsDue: 영상 0건 → 1건(보강 대상) → 2건 이상 순으로 우선 배치한다", () => {
  const camps = [{ id: "two" }, { id: "one" }, { id: "zero" }];
  const counts = { zero: 0, one: 1, two: 4 };
  const due = pickShortsDue(camps, {}, (id) => counts[id], 3);
  assert.deepEqual(due.map((c) => c.id), ["zero", "one", "two"]);
});
