# 데이터 품질 보고 — 2027-01-01

자동 생성(pipeline/scripts/quality-ledger.mjs). 기준·절차는 [docs/DATA_QUALITY_PROCESS.md](../../docs/DATA_QUALITY_PROCESS.md).

- 사실 313,063건 · (캠핑장×속성) 240,391쌍 · 전체 장소 7,849곳 (캠핑장 4,612곳 · 공원·OSM 장소 3,237곳) · 공원·OSM 장소 3,237곳) · 공원·OSM 장소 3,237곳 · 당일 장소 3,237곳) · 공원·OSM 장소 3,237곳 · 당일 장소 3,237곳)
- 평균 신뢰도 **0.769** (+0.001) · 확정 비율 **81.2%** (+0.2)
- 독립 원천 2곳↑ 확증 6,676쌍 (+24) · 충돌(검토 대기) **457** (-2) · 검토 판정 누적 69

## ⚠ 어제보다 나빠진 속성 3개

- CHECKIN_TIME coverage: 3987 → 3812
- CHECKOUT_TIME coverage: 4049 → 3880
- MANNER_TIME coverage: 3146 → 3041

## 신뢰도가 낮은 속성(커버리지 50곳↑) — 다음 수집 우선순위

| 속성 | 커버리지 | 평균 신뢰도 | 확정 % | 충돌 |
|---|---:|---:|---:|---:|
| 후기에 나온 요금 (PRICE_MENTION) | 4316 | 0.377 | 0 | 0 |
| 매너타임 (MANNER_TIME) | 3041 | 0.4 | 5.7 | 0 |
| 얼리 입실 (EARLY_CHECKIN) | 324 | 0.42 | 14.8 | 0 |
| 할인 대상 (DISCOUNT) | 121 | 0.421 | 12.4 | 0 |
| 연박·최소 숙박 (MIN_STAY) | 176 | 0.429 | 18.2 | 0 |
| 레이트 퇴실 (LATE_CHECKOUT) | 220 | 0.429 | 15.5 | 0 |
| 취소·환불 규정 (REFUND_POLICY) | 1040 | 0.525 | 48.2 | 0 |
| 퇴실 시각 (CHECKOUT_TIME) | 3880 | 0.546 | 19.6 | 42 |
| 차량 추가 요금 (EXTRA_CAR_FEE) | 192 | 0.547 | 37.5 | 0 |
| 입실 시각 (CHECKIN_TIME) | 3812 | 0.549 | 19.4 | 68 |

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
- 글램코티지 · 반려견 동반: "NOT_ALLOWED"(0.99, 3곳) vs "ALLOWED"(0.96, 2곳)
