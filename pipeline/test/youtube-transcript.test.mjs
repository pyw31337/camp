import test from "node:test";
import assert from "node:assert/strict";
import { extractFactsFromYoutubeText, extractPlayerMeta, injectYoutubeSpecMentions, parseTranscriptXml } from "../lib/youtube-transcript.mjs";

test("extractPlayerMeta parses shortDescription and Korean captionTrack", () => {
  const html = `
    "shortDescription":"김포 범바위 캠핑장 입실 14:00 퇴실 11:00 전기 600W 파쇄석 사이트 6x8m",
    "captionTracks":[{"baseUrl":"https://www.youtube.com/api/timedtext?v=abc&lang=ko","languageCode":"ko"}]
  `;
  const meta = extractPlayerMeta(html);
  assert.match(meta.description, /범바위 캠핑장/);
  assert.equal(meta.captionUrl, "https://www.youtube.com/api/timedtext?v=abc&lang=ko");
});

test("parseTranscriptXml extracts clean spoken text", () => {
  const xml = `<transcript><text start="0" dur="2">안녕하세요 &amp; 텐트 옆 주차가 가능해요</text><text start="2" dur="2">전기는 600W까지 됩니다</text></transcript>`;
  assert.equal(parseTranscriptXml(xml), "안녕하세요 & 텐트 옆 주차가 가능해요 전기는 600W까지 됩니다");
  const fmt3 = `<timedtext format="3"><body><p t="0" d="10">[음악]</p><p t="10" d="100"><s>김포</s><s>범바위</s><s>입실</s><s>14:00</s></p></body></timedtext>`;
  assert.equal(parseTranscriptXml(fmt3), "김포 범바위 입실 14:00");
});

test("extractFactsFromYoutubeText extracts specs with evidence and MENTION grade", () => {
  const text = "김포 범바위 캠핑장 입실 14:00 퇴실 11:00 전기 600W 반려견 동반 가능 파쇄석 6x8m 텐트 옆 주차 1박 5만원";
  const facts = extractFactsFromYoutubeText(text, "https://www.youtube.com/watch?v=l8fOq-4M5pY", "2026-11-27T13:40:00+09:00");
  const byAttr = Object.fromEntries(facts.map((f) => [f.attr, f.value]));
  assert.equal(byAttr.POWER_MAX_W, 600);
  assert.equal(byAttr.CHECKIN_TIME, "14:00");
  assert.equal(byAttr.CHECKOUT_TIME, "11:00");
  assert.equal(byAttr.PET_POLICY, "ALLOWED");
  assert.equal(byAttr.SITE_SURFACE, "GRAVEL");
  assert.equal(byAttr.SITE_SIZE, "6×8m");
  assert.equal(byAttr.PARKING_MODE, "SITE_ADJACENT");
  assert.equal(byAttr.PRICE_MENTION, 50000);
  assert.ok(facts.every((f) => f.grade === "MENTION" && f.source === "youtube_mention" && f.evidence.length > 0));
});

test("extractFactsFromYoutubeText + injectYoutubeSpecMentions: 자막 단서(매너타임·온수·도킹)를 스펙 시트에 반영한다", () => {
  const spoken = "여기는 매너타임 10시부터고 24시간 온수 잘 나오고 차박 도킹 가능에 종량제 봉투 지급해줍니다.";
  const facts = extractFactsFromYoutubeText(spoken, "https://www.youtube.com/watch?v=ZZZ99999999", "2026-12-02T14:00:00+09:00");
  const byAttr = Object.fromEntries(facts.map((f) => [f.attr, f.value]));
  assert.equal(byAttr.MANNER_TIME, "22:00");
  assert.equal(byAttr.HOT_WATER_OPERATING, "24시간 · 상시 온수");
  assert.equal(byAttr.CAR_DOCKING, "도킹 가능");
  assert.equal(byAttr.TRASH_BAG_POLICY, "종량제 봉투 지급");

  const spec = { version: 1, fields: {} };
  injectYoutubeSpecMentions(spec, facts);
  assert.equal(spec.fields.MANNER_TIME.mentions[0].value, "22:00");
  assert.equal(spec.fields.HOT_WATER_OPERATING.mentions[0].samples[0].label, "유튜브 영상·자막");
  assert.equal(spec.fields.CAR_DOCKING.mentions[0].value, "도킹 가능");
});
