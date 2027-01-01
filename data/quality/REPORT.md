# 데이터 품질 보고 — 2027-01-01

자동 생성(pipeline/scripts/quality-ledger.mjs). 기준·절차는 [docs/DATA_QUALITY_PROCESS.md](../../docs/DATA_QUALITY_PROCESS.md).

- 사실 313,274건 · (캠핑장×속성) 240,410쌍 · 전체 장소 7,849곳 (캠핑장 4,612곳 · 공원·OSM 장소 3,237곳) · 공원·OSM 장소 3,237곳) · 공원·OSM 장소 3,237곳 · 당일 장소 3,237곳) · 공원·OSM 장소 3,237곳 · 당일 장소 3,237곳)
- 평균 신뢰도 **0.769** (+0.001) · 확정 비율 **81.2%** (+0.2)
- 독립 원천 2곳↑ 확증 6,706쌍 (+54) · 충돌(검토 대기) **459** (+0) · 검토 판정 누적 69

## ⚠ 어제보다 나빠진 속성 5개

- REVIEW_PRO_FAMILY_HEALING coverage: 1533 → 1492
- REVIEW_PRO_ACCESSIBILITY coverage: 982 → 952
- CHECKIN_TIME coverage: 3987 → 3816
- CHECKOUT_TIME coverage: 4049 → 3884
- MANNER_TIME coverage: 3146 → 3049

## 신뢰도가 낮은 속성(커버리지 50곳↑) — 다음 수집 우선순위

| 속성 | 커버리지 | 평균 신뢰도 | 확정 % | 충돌 |
|---|---:|---:|---:|---:|
| 후기에 나온 요금 (PRICE_MENTION) | 4322 | 0.378 | 0 | 0 |
| 매너타임 (MANNER_TIME) | 3049 | 0.4 | 5.7 | 0 |
| 할인 대상 (DISCOUNT) | 124 | 0.419 | 12.1 | 0 |
| 얼리 입실 (EARLY_CHECKIN) | 325 | 0.419 | 14.8 | 0 |
| 연박·최소 숙박 (MIN_STAY) | 180 | 0.427 | 17.8 | 0 |
| 레이트 퇴실 (LATE_CHECKOUT) | 222 | 0.428 | 15.3 | 0 |
| 취소·환불 규정 (REFUND_POLICY) | 1040 | 0.525 | 48.2 | 0 |
| 차량 추가 요금 (EXTRA_CAR_FEE) | 195 | 0.544 | 36.9 | 0 |
| 퇴실 시각 (CHECKOUT_TIME) | 3884 | 0.546 | 19.5 | 43 |
| 입실 시각 (CHECKIN_TIME) | 3816 | 0.549 | 19.4 | 67 |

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
