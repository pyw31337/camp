# 데이터 품질 보고 — 2027-01-02

자동 생성(pipeline/scripts/quality-ledger.mjs). 기준·절차는 [docs/DATA_QUALITY_PROCESS.md](../../docs/DATA_QUALITY_PROCESS.md).

- 사실 314,565건 · (캠핑장×속성) 240,998쌍 · 전체 장소 7,849곳 (캠핑장 4,612곳 · 공원·OSM 장소 3,237곳) · 공원·OSM 장소 3,237곳) · 공원·OSM 장소 3,237곳 · 당일 장소 3,237곳) · 공원·OSM 장소 3,237곳 · 당일 장소 3,237곳)
- 평균 신뢰도 **0.768** (+0) · 확정 비율 **81%** (+0)
- 독립 원천 2곳↑ 확증 6,754쌍 (+82) · 충돌(검토 대기) **464** (+4) · 검토 판정 누적 69

## ⚠ 어제보다 나빠진 속성 2개

- REVIEW_PRO_FAMILY_HEALING coverage: 1533 → 1495
- REVIEW_PRO_ACCESSIBILITY coverage: 982 → 952

## 신뢰도가 낮은 속성(커버리지 50곳↑) — 다음 수집 우선순위

| 속성 | 커버리지 | 평균 신뢰도 | 확정 % | 충돌 |
|---|---:|---:|---:|---:|
| 후기에 나온 요금 (PRICE_MENTION) | 4330 | 0.378 | 0 | 0 |
| 매너타임 (MANNER_TIME) | 3173 | 0.401 | 5.5 | 0 |
| 할인 대상 (DISCOUNT) | 135 | 0.408 | 10.4 | 0 |
| 얼리 입실 (EARLY_CHECKIN) | 335 | 0.417 | 14.3 | 0 |
| 연박·최소 숙박 (MIN_STAY) | 184 | 0.426 | 17.4 | 0 |
| 레이트 퇴실 (LATE_CHECKOUT) | 232 | 0.428 | 15.1 | 0 |
| 취소·환불 규정 (REFUND_POLICY) | 1043 | 0.526 | 48.3 | 0 |
| 퇴실 시각 (CHECKOUT_TIME) | 4066 | 0.543 | 18.7 | 44 |
| 입실 시각 (CHECKIN_TIME) | 4002 | 0.545 | 18.5 | 72 |
| 차량 추가 요금 (EXTRA_CAR_FEE) | 193 | 0.546 | 37.3 | 0 |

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
