# 데이터 품질 보고 — 2026-12-18

자동 생성(pipeline/scripts/quality-ledger.mjs). 기준·절차는 [docs/DATA_QUALITY_PROCESS.md](../../docs/DATA_QUALITY_PROCESS.md).

- 사실 313,748건 · (캠핑장×속성) 243,871쌍 · 캠핑장 7,829곳
- 평균 신뢰도 **0.771** (+0.001) · 확정 비율 **81.8%** (+0.2)
- 독립 원천 2곳↑ 확증 6,334쌍 (+32) · 충돌(검토 대기) **429** (+0) · 검토 판정 누적 69

## ⚠ 어제보다 나빠진 속성 4개

- REVIEW_PRO_VIEW coverage: 942 → 910
- CHECKIN_TIME coverage: 3954 → 3777
- CHECKOUT_TIME coverage: 4011 → 3849
- MANNER_TIME coverage: 3124 → 3020

## 신뢰도가 낮은 속성(커버리지 50곳↑) — 다음 수집 우선순위

| 속성 | 커버리지 | 평균 신뢰도 | 확정 % | 충돌 |
|---|---:|---:|---:|---:|
| 후기에 나온 요금 (PRICE_MENTION) | 4242 | 0.374 | 0 | 0 |
| 매너타임 (MANNER_TIME) | 3020 | 0.397 | 5.5 | 0 |
| 얼리 입실 (EARLY_CHECKIN) | 325 | 0.42 | 14.8 | 0 |
| 할인 대상 (DISCOUNT) | 120 | 0.421 | 12.5 | 0 |
| 레이트 퇴실 (LATE_CHECKOUT) | 215 | 0.429 | 15.8 | 0 |
| 연박·최소 숙박 (MIN_STAY) | 175 | 0.436 | 18.9 | 0 |
| 취소·환불 규정 (REFUND_POLICY) | 1035 | 0.522 | 47.7 | 0 |
| 차량 추가 요금 (EXTRA_CAR_FEE) | 190 | 0.538 | 35.8 | 0 |
| 퇴실 시각 (CHECKOUT_TIME) | 3849 | 0.541 | 19.2 | 37 |
| 입실 시각 (CHECKIN_TIME) | 3777 | 0.543 | 19 | 62 |

## 검토 대기열 상위 10건 (전체 data/quality/review-queue.json)

- 남해 포레스 오토캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.984, 4곳)
- 감동스테이캠프 · 반려견 동반: "NOT_ALLOWED"(0.991, 3곳) vs "ALLOWED"(0.977, 4곳)
- 구시포 노을 캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.992, 3곳) vs "ALLOWED"(0.974, 3곳)
- 유식물원 관광농원 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.971, 3곳)
- 백운계곡캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.968, 3곳)
- 갈기산 캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.96, 2곳)
- 주문진글램핑 오토캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.985, 2곳) vs "ALLOWED"(0.96, 2곳)
- 글램코티지 · 반려견 동반: "NOT_ALLOWED"(0.99, 3곳) vs "ALLOWED"(0.96, 2곳)
- 청포대오토캠핑장 · 반려견 동반: "NOT_ALLOWED"(0.99, 3곳) vs "ALLOWED"(0.96, 2곳)
- 여주참숯마을 캠핑장 · 입실 시각: "10:00"(0.99, 2곳) vs "14:00"(0.96, 2곳)
