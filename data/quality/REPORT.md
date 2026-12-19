# 데이터 품질 보고 — 2026-12-19

자동 생성(pipeline/scripts/quality-ledger.mjs). 기준·절차는 [docs/DATA_QUALITY_PROCESS.md](../../docs/DATA_QUALITY_PROCESS.md).

- 사실 314,087건 · (캠핑장×속성) 243,889쌍 · 캠핑장 7,831곳
- 평균 신뢰도 **0.771** (+0.001) · 확정 비율 **81.8%** (+0.2)
- 독립 원천 2곳↑ 확증 6,397쌍 (+74) · 충돌(검토 대기) **440** (+8) · 검토 판정 누적 69

## ⚠ 어제보다 나빠진 속성 4개

- REVIEW_PRO_VIEW coverage: 942 → 907
- CHECKIN_TIME coverage: 3955 → 3773
- CHECKOUT_TIME coverage: 4012 → 3846
- MANNER_TIME coverage: 3124 → 3015

## 신뢰도가 낮은 속성(커버리지 50곳↑) — 다음 수집 우선순위

| 속성 | 커버리지 | 평균 신뢰도 | 확정 % | 충돌 |
|---|---:|---:|---:|---:|
| 후기에 나온 요금 (PRICE_MENTION) | 4247 | 0.375 | 0 | 0 |
| 매너타임 (MANNER_TIME) | 3015 | 0.398 | 5.5 | 0 |
| 얼리 입실 (EARLY_CHECKIN) | 321 | 0.421 | 15 | 0 |
| 할인 대상 (DISCOUNT) | 119 | 0.422 | 12.6 | 0 |
| 레이트 퇴실 (LATE_CHECKOUT) | 214 | 0.43 | 15.9 | 0 |
| 연박·최소 숙박 (MIN_STAY) | 172 | 0.434 | 18.6 | 0 |
| 취소·환불 규정 (REFUND_POLICY) | 1037 | 0.524 | 48 | 0 |
| 퇴실 시각 (CHECKOUT_TIME) | 3846 | 0.542 | 19.4 | 38 |
| 입실 시각 (CHECKIN_TIME) | 3773 | 0.545 | 19.2 | 63 |
| 차량 추가 요금 (EXTRA_CAR_FEE) | 191 | 0.548 | 37.7 | 0 |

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
