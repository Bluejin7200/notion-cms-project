# T132: 현재 검색·필터 조건 전체 결과를 내려주는 CSV 내보내기 API `GET /api/payments/export`를 만든다

> Phase 9 | 관련 기능: F018 | 선행 작업: T107, T130 | 크기: S | 상태: 대기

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
- [ ] `next16-docs`: Route Handler에서 문자열 본문 + 사용자 헤더로 `new Response` 반환 (`node_modules/next/dist/docs/app/api-reference/file-conventions/route.md`)

## 구현 단계
- [ ] 1. Route Handler 작성 (`today = toKstDateString(new Date())`)
- [ ] 2. dev 서버에서 `curl -sD -`(로그인 쿠키)로 헤더·BOM 확인

## 완료 기준
- [ ] 로그인 상태 `GET /api/payments/export?status=approved` → 200, 헤더 3종, 본문 첫 줄이 BOM + 헤더, 행 수 = `GET /api/payments?status=approved`의 `total`
- [ ] 미인증 → 401, `?category=없음` → 400

## 테스트 체크리스트
**Vitest (T133)** — `npx vitest run src/app/api/payments/export/route.test.ts`
- [ ] 준비: 세션·`@/lib/payments/data` 모킹, `vi.useFakeTimers`로 KST 날짜 고정
- [ ] 401 (데이터 미호출)
- [ ] 400 (`it.each`): 잘못된 status·category·overdue=false
- [ ] 200: `content-type`, `content-disposition`에 `filename*=UTF-8''%EC%A7%80%EA%B8%89%EC%9A%94%EC%B2%AD_` + 날짜, `cache-control`
- [ ] 본문: BOM, 행 수 = 필터 결과 수(페이지 크기 10보다 많은 데이터에서도 전체), `page=2&pageSize=1`이 결과에 영향 없음
- [ ] 날짜 경계: UTC 15:00 실행 시 파일명이 KST 다음 날
- [ ] Notion 오류: 429 → 503, object_not_found → 502(list 범위)

**Playwright MCP** — 화면 연결은 T136
- (UI 없음: API 작업)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
