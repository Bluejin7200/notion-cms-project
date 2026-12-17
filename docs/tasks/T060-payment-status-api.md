# T060: 상태 변경 API `POST /api/payments/[id]/status`를 만들어 성공 시 캐시를 즉시 만료

> Phase 4 | 관련 기능: F003, F004, F009 | 선행 작업: T049, T058 | 크기: S | 상태: 완료 (2026-12-17)

## 명세
- PRD F003·F004: 승인/지급완료/반려 처리, 반려 사유 필수. PRD 캐시 정책: 상태 변경 성공 시 해당 태그 즉시 만료.
- `proxy.ts` matcher에 `/api` 없음 → 쓰기 경로도 Route Handler에서 직접 인증 확인.
- 메서드는 `POST` (T002 결론: PATCH 근거 없음).
- 응답 코드: 200(갱신된 상세) / 400(입력) / 401 / 404 / 409(충돌) / 422(전이 불가) / 502·503(Notion).

## 관련 파일
- 생성: `src/app/api/payments/[id]/status/route.ts`
- 참고: `src/lib/api/response.ts`(`parseBody`), `src/lib/validations/payment-status.ts`(T010), `src/lib/payments/update-status.ts`(T058), `src/lib/payments/cache.ts`(T049)

## 착수 전 확인
- [x] T002 결론(ROADMAP 진행 메모): `params`는 Promise(`await params`, `RouteContext<"/api/payments/[id]/status">`), 성공 후 `revalidateTag("payments", { expire: 0 })` (`updateTag`는 Server Action 전용이라 불가)
- [x] `parseBody`의 실패 응답 형태 확인 (`src/lib/api/response.ts`)

## 구현 단계
- [x] 1. `getSession()` 없으면 401
- [x] 2. `parseBody(request, paymentStatusRequestSchema)` 실패 시 400 (첫 이슈 메시지)
- [x] 3. `updatePaymentStatus({ id, ...body }, new Date())`
- [x] 4. 성공 시 `expirePaymentsCache()` 후 200 + 상세
- [x] 5. 실패 시 `notionErrorResponse(error)` (도메인 오류 404·409·422 포함), 캐시 만료 호출하지 않음

## 완료 기준
- [x] 로그인 상태에서 요청 샘플 건에 `{ action: "approve", lastEditedTime }` POST → 200, Notion 상태 "승인"·처리일 KST 오늘
- [x] 같은 요청을 이전 `lastEditedTime`으로 다시 보내면 409 "다른 곳에서 수정됨"
- [x] 미인증 POST → 401, Notion 값 변화 없음

## 테스트 체크리스트
**Vitest (T061)** — `npx vitest run "src/app/api/payments/[id]/status/route.test.ts"`
- [x] 준비: 세션·`update-status`·`cache` 모킹, `new Request(url, { method: "POST", body })`
- [x] 인증 없음 → 401, 서비스 미호출
- [x] 잘못된 입력(`it.each`): 본문 없음, JSON 아님, `action: "cancel"`, 반려 사유 공백, `lastEditedTime` 누락 → 400
- [x] 서버 측 규칙 위반: 서비스가 `PaymentTransitionError` → 422, `PaymentConflictError` → 409, `PaymentNotFoundError` → 404
- [x] Notion 오류: `rate_limited` → 503, `unauthorized` → 502
- [x] 정상: 200 + 상세 형태, `expirePaymentsCache` 1회
- [x] 캐시 만료: 모든 실패 경우 `expirePaymentsCache` 0회

**Playwright MCP** — 화면 연결은 T065·T067 (서버 측 거부는 Phase 4 회귀 8번)
- (UI 없음: API 단독 작업)

## 변경 요약
**바뀐 파일**
- 신규 `src/app/api/payments/[id]/status/route.ts`: `POST` — 세션 401 → `parseBody(paymentStatusRequestSchema)` 400 → `await params` → `updatePaymentStatus({ ...body, id }, new Date())` → 성공 시 `expirePaymentsCache()` 후 200 + 갱신 상세. 실패는 `notionErrorResponse`(도메인 404·409·422, Notion 502·503)로 응답하고 캐시는 만료하지 않음
- 신규 `src/app/api/payments/[id]/status/route.test.ts`(T061): 21개 — 401, 400 8종(본문 없음·JSON 아님·`cancel`·사유 공백/누락/2001자·`lastEditedTime` 누락/형식 오류), 정상(승인·trim된 반려 사유 전달·본문 id 무시), 실패 7종(404·409·422·503·502·Notion 404·예상 밖 오류, 원문 미노출) — 전체 638개 통과

**결정 사항**
- 경로 id를 본문 뒤에 펼쳐 본문에 `id`가 섞여 와도 경로 값을 쓴다 (테스트로 고정)
- Notion 쓰기 성공 후 캐시 만료가 실패하면 500 대신 200을 유지하고 오류 이름만 로그. 쓰기는 이미 반영됐으므로 실패로 안내하면 재시도 시 409가 나 혼란스럽고, 목록·집계는 최대 60초 뒤 반영되며 클라이언트 무효화(T062)가 따로 있음
- `RouteContext<"/api/payments/[id]/status">` 타입은 새 라우트라 `next typegen`(또는 dev 서버 실행) 후에 인식됨

**완료 기준 확인 (dev 서버 + Notion 샘플 "서버 호스팅 비용")**
- 미인증 POST → 401, 값 변화 없음
- 요청 건에 `pay`(버튼 우회) → 422, 상태·처리일·`lastEditedTime` 그대로
- `approve` + 현재 `lastEditedTime` → 200, 상태 "승인"·처리일 2026-12-17(KST 오늘)
- 같은 요청을 이전 `lastEditedTime`으로 재전송 → 409 "다른 곳에서 수정됨"
- 직후 목록 `status=approved` 조회에 바로 반영 (캐시 즉시 만료 확인)

**남은 이슈**
- 확인에 쓴 샘플 "서버 호스팅 비용"은 현재 승인 상태 (웹앱으로는 되돌릴 수 없음, 필요하면 Notion에서 "요청"으로 되돌림)
- 화면 연결은 T062(mutation 훅)·T064(버튼)·T066(반려)
