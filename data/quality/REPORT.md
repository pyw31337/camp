# 데이터 품질 보고 — 2026-12-25

자동 생성(pipeline/scripts/quality-ledger.mjs). 기준·절차는 [docs/DATA_QUALITY_PROCESS.md](../../docs/DATA_QUALITY_PROCESS.md).

- 사실 316,891건 · (캠핑장×속성) 245,428쌍 · 캠핑장 7,840곳
- 평균 신뢰도 **0.77** (+0) · 확정 비율 **81.4%** (+0)
- 독립 원천 2곳↑ 확증 6,529쌍 (+74) · 충돌(검토 대기) **450** (+7) · 검토 판정 누적 69

## ⚠ 어제보다 나빠진 속성 1개

- POWER_MAX_W confidence: 0.696 → 0.675

## 신뢰도가 낮은 속성(커버리지 50곳↑) — 다음 수집 우선순위

| 속성 | 커버리지 | 평균 신뢰도 | 확정 % | 충돌 |
|---|---:|---:|---:|---:|
| 후기에 나온 요금 (PRICE_MENTION) | 4278 | 0.376 | 0 | 0 |
| 매너타임 (MANNER_TIME) | 3138 | 0.399 | 5.4 | 0 |
| 할인 대상 (DISCOUNT) | 128 | 0.406 | 10.2 | 0 |
| 얼리 입실 (EARLY_CHECKIN) | 328 | 0.419 | 14.6 | 0 |
| 레이트 퇴실 (LATE_CHECKOUT) | 224 | 0.428 | 15.2 | 0 |
| 연박·최소 숙박 (MIN_STAY) | 178 | 0.43 | 18 | 0 |
| 취소·환불 규정 (REFUND_POLICY) | 1047 | 0.524 | 47.9 | 0 |
| 퇴실 시각 (CHECKOUT_TIME) | 4037 | 0.54 | 18.6 | 40 |
| 입실 시각 (CHECKIN_TIME) | 3976 | 0.542 | 18.3 | 65 |
| 차량 추가 요금 (EXTRA_CAR_FEE) | 189 | 0.547 | 37.6 | 0 |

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
