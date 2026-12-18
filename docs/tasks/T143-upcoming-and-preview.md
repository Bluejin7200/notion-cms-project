# T143: 임박(7일 내) 판단과 대시보드 미리보기 계산, 목록 `upcoming` 조건을 순수 함수로 만든다

> Phase 10 | 관련 기능: F019 (F001 수정) | 선행 작업: T125 | 크기: M | 상태: 대기

## 명세
- **임박** (ROADMAP 가정 18): 상태 요청·승인 && 예정일 있음 && `today ≤ dueDate ≤ addDays(today, 6)`. 연체(`dueDate < today`)와 겹치지 않음. 날짜는 KST `YYYY-MM-DD` 문자열 비교(기존 `isOverdue`와 같은 방식).
- **미리보기**: `buildPaymentsPreview(records, today, { limit = 5 })` → `{ overdue: { items, total }, upcoming: { items, total } }`. 정렬은 기존 `comparePayments`(예정일 오름차순), `items`는 `toListItem` 결과에서 미리보기용 필드만 담은 `PaymentPreviewItem`(id·title·payee·amount·dueDate·status·isOverdue) — 계좌 등 없음.
- **목록 조건** (가정 19): `paymentsQuerySchema`에 `upcoming: z.literal("true").optional().transform(...)`(기존 `overdue`와 같은 규칙), `filterPayments`에 `upcoming` 적용. `overdue`와 함께 켜면 빈 결과.
- **링크**: `buildPaymentsHref({ upcoming: true })` → `/dashboard/payments?upcoming=true`. 기존 `DASHBOARD_CARD_LINKS` 값은 바뀌지 않아야 함.

## 관련 파일
- 수정: `src/lib/payments/rules.ts` — `isUpcoming(payment, today, days = 7)`, `UPCOMING_DAYS = 7`
- 생성: `src/lib/payments/preview.ts` — `buildPaymentsPreview` (공용 순수 모듈)
- 수정: `src/lib/payments/types.ts` — `PaymentPreviewItem`, `PaymentsPreview`
- 수정: `src/lib/validations/payments-query.ts` — `upcoming`
- 수정: `src/lib/payments/query.ts` — `filterPayments`에 `upcoming`
- 수정: `src/lib/payments/links.ts` — `PaymentsLinkOptions.upcoming`
- 참고: `src/lib/date-kst.ts`(`addDays`), `src/lib/payments/rules.ts`(`isOverdue`·`OVERDUE_TARGET_STATUSES`), `src/lib/payments/query.ts`(`comparePayments`), `src/lib/payments/summary.ts`(반복 구조)

## 착수 전 확인
- [ ] T101에서 확정된 임박 범위(오늘 포함 7일 / 다른 값) 확인

## 구현 단계
- [ ] 1. `isUpcoming`
- [ ] 2. 스키마·`filterPayments`·링크에 `upcoming`
- [ ] 3. `buildPaymentsPreview` (한 번 순회로 두 목록 수집 → 정렬 → `slice(0, limit)`)

## 완료 기준
- [ ] `isUpcoming({ status: "approved", dueDate: "2026-12-24" }, "2026-12-18")` = true, `"2026-12-25"` = false, `"2026-12-17"` = false
- [ ] `GET /api/payments?upcoming=true` 결과가 모두 임박 건, `upcoming=true&overdue=true` → 빈 목록
- [ ] 미리보기 `items` 최대 5, `total`은 전체 건수

## 테스트 체크리스트
**Vitest (T144)** — `npx vitest run src/lib/payments/rules.test.ts src/lib/payments/preview.test.ts src/lib/payments/query.test.ts src/lib/validations/payments-query.test.ts src/lib/payments/links.test.ts`
- [ ] 임박 경계 표(`it.each`): 어제·오늘·+1·+6·+7, 빈 예정일
- [ ] 상태 5종 × (오늘 예정) 조합: 요청·승인만 true
- [ ] 월말·연말 경계: today `2026-12-28` → `2027-01-03` 포함, `2027-01-04` 제외
- [ ] `now` 주입: UTC `2026-12-17T15:00:00Z` → today `2026-12-18`(KST)로 계산한 결과
- [ ] 연체·임박 배타: 같은 레코드가 둘 다 true가 되는 경우 없음
- [ ] 미리보기: 0건 / 3건 / 7건(상위 5, total 7) / 정렬(예정일 → 제목) / 항목 키 허용 목록(계좌·메모 없음)
- [ ] 스키마: `upcoming=true` 통과, `false`·`1` 실패
- [ ] 필터: `upcoming`만 / `upcoming`+`overdue` 빈 결과 / `upcoming`+분류
- [ ] 링크: `{ upcoming: true }`, 기존 카드 링크 값 불변

**Playwright MCP** — 화면 연결은 T149
- (UI 없음: 순수 함수·스키마)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
