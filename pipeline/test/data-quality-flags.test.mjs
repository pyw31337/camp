import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDataQualityFlags } from '../lib/data-quality-flags.mjs';

const today = new Date('2026-12-17T00:00:00Z');

test('area 권역을 채우고 시·군구 표기를 권역으로 통일한다', () => {
  const camps = [
    { id: '1', name: '가', sido: '경기', sigungu: '가평군', addr: '경기 가평군 1', lat: 1, lng: 2 },
    { id: '2', name: '나', sido: '강원', sigungu: '홍천군', area: '강원 홍천군', addr: '강원 홍천군 2', lat: 1, lng: 2 },
    { id: '3', name: '다', sido: '세종', addr: null, lat: 1, lng: 2 },
  ];
  const stats = applyDataQualityFlags(camps, { today });
  assert.equal(camps[0].area, '서울·경기');
  assert.equal(camps[1].area, '강원');
  assert.equal(camps[2].area, '충청');
  assert.equal(camps[2].sigungu, '세종시');
  assert.equal(stats.areaFilled, 2);
  assert.equal(stats.areaNormalized, 1);
});

test('이름+주소 중복은 삭제 없이 서로 표시하고 결측을 보완한다', () => {
  const camps = [
    { id: '10', name: '같은 캠핑장', sido: '경기', sigungu: '가평군', addr: '경기 가평군 설악면 1', lat: 1, lng: 2, homepage: 'https://dead.example/', dl: ['https://dead.example/'] },
    { id: 'loc-10', name: '같은캠핑장', sido: '경기', sigungu: '가평군', addr: '경기 가평군 설악면 1', lat: 1, lng: 2, tel: '031-000-0000', homepage: 'https://live.example/', fee: { min: 40000, max: 60000, checked_at: '2026-12-01' } },
  ];
  const stats = applyDataQualityFlags(camps, { today });
  assert.equal(camps.length, 2);
  assert.ok(camps[0].dq.includes('dup:loc-10'));
  assert.ok(camps[1].dq.includes('dup:10'));
  assert.equal(camps[0].tel, '031-000-0000');
  assert.equal(camps[0].homepage, 'https://live.example/');
  assert.deepEqual(camps[0].dl, ['https://dead.example/']);
  assert.ok(camps[0].dq.includes('dead_link'));
  assert.equal(stats.dupGroups, 1);
});

test('요금 극단값·오래된 확인일·tiers 불일치를 플래그로 남긴다', () => {
  const camps = [
    { id: '1', name: '가', sido: '제주', sigungu: '제주시', addr: '제주 1', lat: 1, lng: 2, tel: '064', homepage: 'https://a.example/', fee: { min: 1000, max: 990000, checked_at: '2025-01-01', tiers: [['사이트', 30000, 50000, 0]] } },
    { id: '2', name: '나', sido: '제주', sigungu: '제주시', addr: '제주 2', lat: 1, lng: 2, types: ['공원'] },
  ];
  applyDataQualityFlags(camps, { today });
  assert.ok(camps[0].dq.includes('fee_review'));
  assert.ok(camps[0].dq.includes('fee_stale'));
  assert.ok(camps[0].dq.includes('fee_tier_mismatch'));
  assert.equal(camps[1].dq, undefined);
});
