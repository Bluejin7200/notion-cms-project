# T145: 대시보드 요약 API 응답에 연체·임박 미리보기를 포함한다

> Phase 10 | 관련 기능: F019 (F005·F006 수정) | 선행 작업: T138, T143 | 크기: S | 상태: 대기

## 명세
- `GET /api/payments/summary`가 같은 스냅샷(`listPaymentsSnapshot`, 60초 캐시)에서 `summarizePayments` + `buildPaymentsPreview`를 계산해 `{ ...summary, preview, fetchedAt }` 반환. 별도 API를 만들지 않아 대시보드 요청 1회 유지, 목록·집계와 같은 캐시 항목 공유.
- `PaymentsSummary` 타입에 `preview: PaymentsPreview` 추가.
- 오늘은 서버 KST(`toKstDateString(new Date())`).

## 관련 파일
- 수정: `src/app/api/payments/summary/route.ts`
- 수정: `src/lib/payments/types.ts` (`PaymentsSummary.preview`)
- 참고: `src/lib/payments/summary.ts`, `src/lib/payments/preview.ts`(T143), `src/lib/payments/data.ts`(T138 `listPaymentsSnapshot`)

## 착수 전 확인
- [ ] T138 변경 요약의 스냅샷 함수 이름 확인

## 구현 단계
- [ ] 1. Route Handler에서 미리보기 계산·응답 추가
- [ ] 2. `src/lib/api/payments.ts` 타입 영향 확인(`fetchPaymentsSummary` 반환 타입 자동 반영)

## 완료 기준
- [ ] 로그인 상태 `GET /api/payments/summary` 응답에 `preview.overdue.items`(≤5)·`total`, `preview.upcoming.items`(≤5)·`total`
- [ ] `preview.overdue.total` = 기존 `overdue.count`

## 테스트 체크리스트
**Vitest (T146)** — `npx vitest run src/app/api/payments/summary/route.test.ts`
- [ ] 401 (데이터 미호출)
- [ ] 정상: 응답 형태, `preview.overdue.total === overdue.count`, 항목 키에 `account`·`memo` 없음
- [ ] 날짜 고정(`vi.useFakeTimers`): UTC 15:00 실행 시 KST 다음 날 기준 임박
- [ ] Notion 오류: 429 → 503, 데이터 소스 없음 → 502

**Playwright MCP** — 화면 연결은 T149
- (UI 없음: API 작업)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
