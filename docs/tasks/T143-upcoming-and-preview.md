# T143: 임박(7일 내) 판단과 대시보드 미리보기 계산, 목록 `upcoming` 조건을 순수 함수로 만든다

> Phase 10 | 관련 기능: F019 (F001 수정) | 선행 작업: T125 | 크기: M | 상태: 완료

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
- [x] T101에서 확정된 임박 범위(오늘 포함 7일 / 다른 값) 확인

## 구현 단계
- [x] 1. `isUpcoming`
- [x] 2. 스키마·`filterPayments`·링크에 `upcoming`
- [x] 3. `buildPaymentsPreview` (한 번 순회로 두 목록 수집 → 정렬 → `slice(0, limit)`)

## 완료 기준
- [x] `isUpcoming({ status: "approved", dueDate: "2026-12-24" }, "2026-12-18")` = true, `"2026-12-25"` = false, `"2026-12-17"` = false
- [x] `GET /api/payments?upcoming=true` 결과가 모두 임박 건, `upcoming=true&overdue=true` → 빈 목록
- [x] 미리보기 `items` 최대 5, `total`은 전체 건수

## 테스트 체크리스트
**Vitest (T144)** — `npx vitest run src/lib/payments/rules.test.ts src/lib/payments/preview.test.ts src/lib/payments/query.test.ts src/lib/validations/payments-query.test.ts src/lib/payments/links.test.ts`
- [x] 임박 경계 표(`it.each`): 어제·오늘·+1·+6·+7, 빈 예정일
- [x] 상태 5종 × (오늘 예정) 조합: 요청·승인만 true
- [x] 월말·연말 경계: today `2026-12-28` → `2027-01-03` 포함, `2027-01-04` 제외
- [x] `now` 주입: UTC `2026-12-17T15:00:00Z` → today `2026-12-18`(KST)로 계산한 결과
- [x] 연체·임박 배타: 같은 레코드가 둘 다 true가 되는 경우 없음
- [x] 미리보기: 0건 / 3건 / 7건(상위 5, total 7) / 정렬(예정일 → 제목) / 항목 키 허용 목록(계좌·메모 없음)
- [x] 스키마: `upcoming=true` 통과, `false`·`1` 실패
- [x] 필터: `upcoming`만 / `upcoming`+`overdue` 빈 결과 / `upcoming`+분류
- [x] 링크: `{ upcoming: true }`, 기존 카드 링크 값 불변

**Playwright MCP** — 화면 연결은 T149
- (UI 없음: 순수 함수·스키마)

## 변경 요약
- 수정 `src/lib/payments/rules.ts`: `UPCOMING_DAYS = 7`, `isUpcoming(payment, today, days)` — 요청·승인 && `today ≤ dueDate ≤ addDays(today, days - 1)`, 빈 예정일 false (연체와 같은 대상 상태 집합 재사용)
- 신규 `src/lib/payments/preview.ts`: `PAYMENTS_PREVIEW_LIMIT = 5`, `buildPaymentsPreview(records, today, { limit })` — 한 번 순회로 연체/임박 분리 → `comparePayments` 정렬 → 상위 limit건 + total. 항목은 허용 목록으로 직접 구성(`toListItem`을 거치지 않음: 요청자·분류·처리일·수정 시각까지 빼려면 직접 고르는 편이 단순)
- 수정 `src/lib/payments/types.ts`: `PaymentPreviewItem`(id·title·payee·amount·dueDate·status·isOverdue), `PaymentPreviewList`, `PaymentsPreview`
- 수정 `src/lib/validations/payments-query.ts`: `upcoming`(`"true"`만, 오류 "7일 내 조건은 true만 허용합니다.") → 목록·CSV API 모두 적용
- 수정 `src/lib/payments/query.ts`: `filterPayments`에 `upcoming` (연체와 함께 켜면 빈 결과)
- 수정 `src/lib/payments/links.ts`: `PaymentsLinkOptions.upcoming` → `?upcoming=true`. 기존 카드 링크 값 불변
- 함께 수정(스키마 출력 타입에 `upcoming: boolean`이 생겨 필요): `src/lib/api/payments.ts`(`upcoming=true`는 기존 키 순서를 바꾸지 않게 맨 끝), `src/hooks/use-payments-params.ts`(nuqs `upcoming` 파서), `payments-table.tsx`·`payments-export-button.tsx`(URL 조건 전달, "필터 초기화"에 포함). 토글 UI는 T147
- 착수 전 확인: 임박 범위는 PRD 결정 11 "오늘 포함 7일"로 확정되어 있음
- 테스트(T144): 신규 49개 — rules(경계 7·상태 5·월말/연말 4·UTC now 주입·days 변경·연체/임박 배타), preview(0·3·7건, limit, 분류·제외, 동률 제목 순, 항목 키 허용 목록, 입력 불변), query(upcoming 단독·+연체·+분류·+지급완료·queryPayments 건수), 스키마(true/생략/거부 4종/연체와 동시), links(주소·nuqs/스키마 일관성·카드 링크 불변), api(파라미터 2종). 기존 기대값은 `upcoming: false` 추가. 전체 1050개 통과, lint·tsc 통과
- 실제 API 확인(dev, 오늘 2026-12-21): `upcoming=true` → 1건(12-24 요청, 전체 30건에서 계산한 기대값과 일치), `upcoming=true&overdue=true` → 0건, `upcoming=false` → 400, CSV `upcoming=true` → 머리글+1행
- 남은 이슈: 없음 (요약 API 연결은 T145)
