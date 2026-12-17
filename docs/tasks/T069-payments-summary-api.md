# T069: 대시보드 요약 API `GET /api/payments/summary`와 클라이언트 쿼리 옵션을 작성

> Phase 5 | 관련 기능: F005, F006, F007, F009 | 선행 작업: T018, T049, T051 | 크기: S | 상태: 완료

## 명세
- PRD F005·F006·F007: 이번 주/이번 달 지급 예정 금액, 상태별 건수, 연체 건수·금액. 날짜 판단은 서버에서 KST.
- PRD 캐시 정책: 집계도 60초 태그 캐시 → 목록과 **같은 캐시 항목**(`getCachedPaymentRecords`)을 사용해 Notion 조회를 늘리지 않는다.
- 정적 세그먼트 `summary`가 동적 `[id]`보다 우선하는지 확인 → 확인 완료 (변경 요약 참고).

## 관련 파일
- 생성: `src/app/api/payments/summary/route.ts`
- 수정: `src/lib/api/payments.ts` (`fetchPaymentsSummary`, `paymentsSummaryQueryOptions`)
- 참고: `src/lib/payments/summary.ts`(T018), `src/app/api/payments/route.ts`(T025·T051)

## 착수 전 확인
- [x] `next16-docs`로 같은 폴더의 정적 세그먼트(`summary`·`refresh`)와 동적 세그먼트(`[id]`) 우선순위 확인

## 구현 단계
- [x] 1. `GET`: `getSession()` 없으면 401
- [x] 2. `getCachedPaymentRecords()` → `summarizePayments(records, toKstDateString(new Date()))` → JSON
- [x] 3. Notion 오류는 `notionErrorResponse`
- [x] 4. 클라이언트: `fetchPaymentsSummary()`, `paymentsSummaryQueryOptions()`(키 `paymentsKeys.summary` = `["payments", "summary"]`)

## 완료 기준
- [x] 로그인 상태 `GET /api/payments/summary` → 200, `{ counts, unknownCount, thisWeekAmount, thisMonthAmount, overdue }`
- [x] 요약의 상태별 건수 합 + unknownCount = 목록 전체 `total`
- [x] 미인증 → 401

## 테스트 체크리스트
**Vitest (T070)** — `npx vitest run src/app/api/payments/summary/route.test.ts`
- [x] 준비: 세션·`@/lib/payments/cache` 모킹(픽스처 레코드), `vi.useFakeTimers` + `setSystemTime`으로 `now` 고정
- [x] 인증 없음 → 401, 캐시 함수 미호출
- [x] 정상: 응답 형태와 값(픽스처 기준 기대 합계)
- [x] 캐시 공유: `getCachedPaymentRecords` 호출, 저장소 직접 호출 없음
- [x] 날짜: 시스템 시간 `2026-11-15T15:30:00Z`(KST 16일 월요일) → 새 주 범위로 계산
- [x] Notion 오류: `rate_limited` → 503, 그 외 → 502
- [x] 쿼리 키(`src/lib/api/payments.test.ts`에 추가): `paymentsSummaryQueryOptions().queryKey`가 `["payments", "summary"]` (무효화 대상 포함)

**Playwright MCP** — 화면 연결은 T074
- (UI 없음: API 단독 작업)

## 변경 요약
**바뀐 파일**
- 신규 `src/app/api/payments/summary/route.ts`: `GET` — 세션 없으면 401 → `listPaymentRecords()` → `summarizePayments(records, toKstDateString(new Date()))` → `PaymentsSummary` JSON. Notion 오류는 `notionErrorResponse(error, "list")`(rate_limited 503, 그 외 502, 원문 메시지 노출 없음)
- `src/lib/api/payments.ts`: `fetchPaymentsSummary()`, `paymentsSummaryQueryOptions()`(키 `paymentsKeys.summary` = `["payments", "summary"]`, 앱 기본 staleTime 사용)
- 신규 `src/app/api/payments/summary/route.test.ts` (T070, 12개): 401·데이터 함수 미호출 / 응답 형태·값 / 건수 합 + unknownCount = 전체 / 캐시 진입점만 호출(단건 조회 없음) / 빈 데이터 / KST 경계 3종(UTC 일요일·KST 월요일 새 주, KST 일요일 밤 지난주, KST 다음 달 1일) / Notion 오류 503·502
- `src/lib/api/payments.test.ts` (T070, 2개): 요약 호출 URL, 쿼리 키 `["payments", "summary"]`와 `paymentsKeys.all` 무효화 시 함께 무효화

**착수 전 확인 결과**
- 정적·동적 세그먼트 우선순위: 로컬 Next 문서에는 명시적 문장이 없어 실측으로 확인. 같은 폴더의 `refresh`(T054)가 이미 `[id]`와 공존해 동작 중이고, dev 서버에서 `GET /api/payments/summary`가 요약 응답 200(`[id]`였다면 상세 형태·404)을 반환 → 정적 세그먼트 우선

**결정 사항**
- 명세의 `getCachedPaymentRecords()` 직접 호출 대신 `listPaymentRecords()`(`src/lib/payments/data.ts`)를 사용: Route Handler는 data.ts만 거친다는 T023 규칙 유지. data.ts가 `getCachedPaymentRecords`를 그대로 반환하므로 목록과 같은 캐시 항목(태그 `payments`, 60초)을 공유하며, 테스트도 목록 라우트와 같이 `@/lib/payments/data`를 모킹
- Notion 오류 범위는 `"list"`: 전체 조회이므로 object_not_found는 data source 설정 문제(502 "Notion 연결을 확인해 주세요.")로 처리

**검증 결과** (dev 서버, Notion 샘플)
- 미인증 → 401 `{"message":"로그인이 필요합니다."}` ✅
- 로그인 → 200 `{ counts: { requested 10, approved 8, paid 7, rejected 5 }, unknownCount 0, thisWeekAmount, thisMonthAmount, overdue: { count 4, ... } }` ✅
- 건수 합 30 = 목록 `total` 30 ✅
- `npx vitest run` 두 파일 67개 통과, `tsc --noEmit`·eslint 통과

**남은 이슈**
- 없음 (화면 연결은 T073·T074)
