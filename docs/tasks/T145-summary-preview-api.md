# T145: 대시보드 요약 API 응답에 연체·임박 미리보기를 포함한다

> Phase 10 | 관련 기능: F019 (F005·F006 수정) | 선행 작업: T138, T143 | 크기: S | 상태: 완료

## 명세
- `GET /api/payments/summary`가 같은 스냅샷(`listPaymentsSnapshot`, 60초 캐시)에서 `summarizePayments` + `buildPaymentsPreview`를 계산해 `{ ...summary, preview, fetchedAt }` 반환. 별도 API를 만들지 않아 대시보드 요청 1회 유지, 목록·집계와 같은 캐시 항목 공유.
- `PaymentsSummary` 타입에 `preview: PaymentsPreview` 추가.
- 오늘은 서버 KST(`toKstDateString(new Date())`).

## 관련 파일
- 수정: `src/app/api/payments/summary/route.ts`
- 수정: `src/lib/payments/types.ts` (`PaymentsSummary.preview`)
- 참고: `src/lib/payments/summary.ts`, `src/lib/payments/preview.ts`(T143), `src/lib/payments/data.ts`(T138 `listPaymentsSnapshot`)

## 착수 전 확인
- [x] T138 변경 요약의 스냅샷 함수 이름 확인

## 구현 단계
- [x] 1. Route Handler에서 미리보기 계산·응답 추가
- [x] 2. `src/lib/api/payments.ts` 타입 영향 확인(`fetchPaymentsSummary` 반환 타입 자동 반영)

## 완료 기준
- [x] 로그인 상태 `GET /api/payments/summary` 응답에 `preview.overdue.items`(≤5)·`total`, `preview.upcoming.items`(≤5)·`total`
- [x] `preview.overdue.total` = 기존 `overdue.count`

## 테스트 체크리스트
**Vitest (T146)** — `npx vitest run src/app/api/payments/summary/route.test.ts`
- [x] 401 (데이터 미호출)
- [x] 정상: 응답 형태, `preview.overdue.total === overdue.count`, 항목 키에 `account`·`memo` 없음
- [x] 날짜 고정(`vi.useFakeTimers`): UTC 15:00 실행 시 KST 다음 날 기준 임박
- [x] Notion 오류: 429 → 503, 데이터 소스 없음 → 502

**Playwright MCP** — 화면 연결은 T149
- (UI 없음: API 작업)

## 변경 요약
- 수정 `src/app/api/payments/summary/route.ts`: 같은 스냅샷(`listPaymentsSnapshot`)으로 `summarizePayments` + `buildPaymentsPreview` → `{ ...summary, preview, fetchedAt }`. 오늘은 `toKstDateString(new Date())` 한 번만 계산해 둘에 같이 사용
- 수정 `src/lib/payments/types.ts`: `PaymentsSummaryWithPreview = PaymentsSummary & { preview: PaymentsPreview }`
- 수정 `src/lib/api/payments.ts`: `fetchPaymentsSummary` 반환 타입을 `WithFetchedAt<PaymentsSummaryWithPreview>`로
- 결정(명세와 다름): 명세는 `PaymentsSummary`에 `preview`를 직접 추가하라고 했지만, 그러면 집계 함수 `summarizePayments`가 미리보기까지 만들어야 한다. 집계 타입은 그대로 두고 응답 타입을 따로 선언해 두 순수 함수의 역할을 나눴다(기존 `WithFetchedAt`과 같은 방식). 대시보드 카드(`SummaryCards`)는 `PaymentsSummary`만 받으므로 영향 없음
- 착수 전 확인: T138 스냅샷 함수는 `listPaymentsSnapshot`
- 테스트(T146): `summary/route.test.ts` 신규 5개 — `preview.overdue.total === overdue.count`, 민감 필드(계좌·메모·증빙·Notion 주소)가 섞인 레코드에서도 항목 키 7개만, 상위 5건·total 7, UTC 15:00 → KST 다음 날 기준 임박/연체, 조회 1회. 기존 정상·빈 데이터 기대값에 `preview` 추가, 401·429→503·502는 기존 케이스 그대로 통과. 전체 1055개, lint·tsc 통과
- 실제 API 확인(dev, 2026-12-21): `overdue.count` 8 = `preview.overdue.total` 8, 연체 항목 5건(예정일 순), 임박 1건(12-24), 항목 키 7개, 미인증 401
- 남은 이슈: 없음 (화면 연결은 T147)
