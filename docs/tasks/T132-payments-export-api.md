# T132: 현재 검색·필터 조건 전체 결과를 내려주는 CSV 내보내기 API `GET /api/payments/export`를 만든다

> Phase 9 | 관련 기능: F018 | 선행 작업: T107, T130 | 크기: S | 상태: 완료

## 명세
- 로그인 필요(`/api`는 proxy 대상 아님 → `getSession()` 401).
- 쿼리: `q`·`status`·`overdue`·`category`(T143 이후 `upcoming`도) — `paymentsFilterSchema`(T125) 검증, `page`·`pageSize`는 무시(스키마에서 제외되어 있으므로 들어와도 버림). 실패 400 첫 이슈 메시지.
- 데이터: `listPaymentRecords()`(60초 캐시, 목록과 같은 항목) → `filterPayments` → `toPaymentsCsv`. 최대 10,000행(저장소 상한).
- 응답: 200, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: buildAttachmentDisposition("지급요청_<YYYYMMDD>.csv", "payments-<YYYYMMDD>.csv")`(KST 오늘), `Cache-Control: private, no-store`.
- Notion 오류 → `notionErrorResponse(error, "list")` (목록과 같은 규칙).
- 정적 세그먼트 `export`가 동적 `[id]`보다 우선 (v1 진행 메모 T069 실측).

## 관련 파일
- 생성: `src/app/api/payments/export/route.ts`
- 참고: `src/app/api/payments/route.ts`(세션·검증·오류 패턴 그대로), `src/lib/payments/query.ts`(`filterPayments`), `src/lib/payments/csv.ts`(T130), `src/lib/http/content-disposition.ts`·`src/lib/date-kst.ts`(T107 `toCompactDate`)

## 착수 전 확인
- [x] `next16-docs`: Route Handler에서 문자열 본문 + 사용자 헤더로 `new Response` 반환 (`node_modules/next/dist/docs/app/api-reference/file-conventions/route.md`)

## 구현 단계
- [x] 1. Route Handler 작성 (`today = toKstDateString(new Date())`)
- [x] 2. dev 서버에서 `curl -sD -`(로그인 쿠키)로 헤더·BOM 확인

## 완료 기준
- [x] 로그인 상태 `GET /api/payments/export?status=approved` → 200, 헤더 3종, 본문 첫 줄이 BOM + 헤더, 행 수 = `GET /api/payments?status=approved`의 `total`
- [x] 미인증 → 401, `?category=없음` → 400

## 테스트 체크리스트
**Vitest (T133)** — `npx vitest run src/app/api/payments/export/route.test.ts`
- [x] 준비: 세션·`@/lib/payments/data` 모킹, `vi.useFakeTimers`로 KST 날짜 고정
- [x] 401 (데이터 미호출)
- [x] 400 (`it.each`): 잘못된 status·category·overdue=false
- [x] 200: `content-type`, `content-disposition`에 `filename*=UTF-8''%EC%A7%80%EA%B8%89%EC%9A%94%EC%B2%AD_` + 날짜, `cache-control`
- [x] 본문: BOM, 행 수 = 필터 결과 수(페이지 크기 10보다 많은 데이터에서도 전체), `page=2&pageSize=1`이 결과에 영향 없음
- [x] 날짜 경계: UTC 15:00 실행 시 파일명이 KST 다음 날
- [x] Notion 오류: 429 → 503, object_not_found → 502(list 범위)

**Playwright MCP** — 화면 연결은 T136
- (UI 없음: API 작업)

## 변경 요약
- 신규 `src/app/api/payments/export/route.ts`: 세션 401 → `paymentsFilterSchema` 400(첫 이슈 메시지) → `listPaymentRecords`(60초 캐시) → `filterPayments` → `ReadableStream` 응답. 헤더 `text/csv; charset=utf-8`, `buildAttachmentDisposition("지급요청_<YYYYMMDD>.csv", "payments-<YYYYMMDD>.csv")`(KST), `private, no-store`. Notion 오류는 `notionErrorResponse(error, "list")`
- 착수 전 확인: `node_modules/next/dist/docs/app/api-reference/file-conventions/route.md` "Streaming" — `new Response(ReadableStream)` 반환 방식
- 결정: 명세의 문자열 본문 대신 ROADMAP 가정 15대로 스트리밍. `start`에서 BOM + 머리글, `pull`마다 500행씩 `TextEncoder`로 인코딩(T130의 `toPaymentsCsvHeader`·`toPaymentsCsvRow` 사용). 데이터 조회·필터는 스트림 시작 전에 끝내 Notion 오류를 JSON 오류 응답으로 돌려줌
- 테스트(T133): `route.test.ts` 신규 19개 — 401(데이터 미호출), 400 4종(status·category·overdue=false·q 길이), 헤더 3종·`filename*` 한글 인코딩, UTC 15:00 → KST 다음 날 파일명, BOM·끝 CRLF(바이트로 디코딩해 BOM 확인), 페이지 크기 무관 전체 행, `page=2&pageSize=1` 무영향, 정렬, 조건 조합, 빈 결과, 1,201행(묶음 3개) 순서, 민감 필드 미출력, Notion 429→503·404→502·500→502. 전체 952개 통과, lint·tsc 통과
- dev 서버 확인(Notion 샘플 30건): 미인증 401, `?category=없음` 400, `?status=approved&page=2&pageSize=1` → 200 + 헤더 3종 + `Transfer-Encoding: chunked`, 본문 첫 3바이트 `EF BB BF`, 행 8 = 목록 `total` 8, 조건 없이 30행 = 목록 30
- 남은 이슈: 없음 (브라우저 다운로드·엑셀 표시 확인은 T136)
