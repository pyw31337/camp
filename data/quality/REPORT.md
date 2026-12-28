# 데이터 품질 보고 — 2026-12-28

자동 생성(pipeline/scripts/quality-ledger.mjs). 기준·절차는 [docs/DATA_QUALITY_PROCESS.md](../../docs/DATA_QUALITY_PROCESS.md).

- 사실 310,729건 · (캠핑장×속성) 238,490쌍 · 전체 장소 7,840곳 (캠핑장 4,603곳 · 공원·OSM 장소 3,237곳) · 공원·OSM 장소 3,237곳) · 공원·OSM 장소 3,237곳 · 당일 장소 3,237곳) · 공원·OSM 장소 3,237곳 · 당일 장소 3,237곳)
- 평균 신뢰도 **0.767** (-0.003) · 확정 비율 **80.8%** (-0.6)
- 독립 원천 2곳↑ 확증 6,611쌍 (+52) · 충돌(검토 대기) **459** (+4) · 검토 판정 누적 69

## ⚠ 어제보다 나빠진 속성 4개

- OPEN_SPRING coverage: 3799 → 2526
- OPEN_SUMMER coverage: 3799 → 2526
- OPEN_WINTER coverage: 3799 → 2526
- OPERATING_STATUS coverage: 7840 → 4582

## 신뢰도가 낮은 속성(커버리지 50곳↑) — 다음 수집 우선순위

| 속성 | 커버리지 | 평균 신뢰도 | 확정 % | 충돌 |
|---|---:|---:|---:|---:|
| 후기에 나온 요금 (PRICE_MENTION) | 4294 | 0.377 | 0 | 0 |
| 매너타임 (MANNER_TIME) | 3145 | 0.4 | 5.5 | 0 |
| 할인 대상 (DISCOUNT) | 128 | 0.41 | 10.9 | 0 |
| 얼리 입실 (EARLY_CHECKIN) | 329 | 0.419 | 14.6 | 0 |
| 레이트 퇴실 (LATE_CHECKOUT) | 225 | 0.428 | 15.1 | 0 |
| 연박·최소 숙박 (MIN_STAY) | 179 | 0.429 | 17.9 | 0 |
| 취소·환불 규정 (REFUND_POLICY) | 1045 | 0.524 | 47.8 | 0 |
| 퇴실 시각 (CHECKOUT_TIME) | 4046 | 0.541 | 18.7 | 41 |
| 입실 시각 (CHECKIN_TIME) | 3984 | 0.543 | 18.5 | 69 |
| 차량 추가 요금 (EXTRA_CAR_FEE) | 188 | 0.548 | 37.8 | 0 |

## 검토 대기열 상위 10건 (전체 data/quality/review-queue.json)

- 남해 포레스 오토캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.984, 4곳)
- 감동스테이캠프 · 반려견 동반: "NOT_ALLOWED"(0.991, 3곳) vs "ALLOWED"(0.977, 4곳)
- 구시포 노을 캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.992, 3곳) vs "ALLOWED"(0.974, 3곳)
- 하느제 캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.988, 3곳) vs "ALLOWED"(0.974, 3곳)
- 유식물원 관광농원 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.971, 3곳)
- 백운계곡캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.968, 3곳)
- 몽산포해변캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.968, 3곳)
- 갈기산 캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.96, 2곳)
- 주문진글램핑 오토캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.96, 2곳)
- 동산계곡 야영장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.96, 2곳)
