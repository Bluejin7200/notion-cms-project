# T112: 토큰으로 내역서를 조회하는 서비스와 링크 발급 API `POST /api/payments/[id]/statement-link`를 만든다

> Phase 8 | 관련 기능: F014 | 선행 작업: T105, T110 | 크기: M | 상태: 대기

## 명세
- (2026-12-18 prd-validator) Notion에서 휴지통·보관 처리된 페이지(`in_trash`/`is_archived` 참)도 "없는 건"과 같은 404로 처리한다. 실제 응답(200+`in_trash` 또는 404)은 T138에서 실측하고 결과에 맞춰 검사 위치를 정한다.
- **조회 서비스** `getStatement(id, token, now)` (서버 전용): 공개 페이지(T117)·PDF(T121)가 공유.
  1. `verifyStatementToken(token, id, now)` 실패 → `{ kind: "not-found" }` (**Notion 호출 없음** — 무작위 요청이 Notion 속도 제한에 닿지 않게)
  2. `findPaymentRecord(id)` (캐시 없음, `src/lib/payments/data.ts`) → `null`이면 not-found
  3. `toStatement(record, now, exp)` → `null`(지급완료 아님)이면 not-found
  4. 성공 → `{ kind: "ok", statement }`
  - Notion의 404 이외 오류(429·5xx·인증)는 throw → 호출자가 `toNotionHttpError`로 매핑. 잘못된 id 형식의 `validation_error`도 not-found로 처리 (기존 `mapNotionCode` 규칙상 404)
- **발급 API** (로그인 필요, `/api`는 proxy 대상이 아니므로 직접 `getSession()`):
  - 401 미인증 → `findPaymentRecord(id)` 실패 시 `notionErrorResponse(error)` → `null`이면 404 → `status !== "paid"`면 422 "지급완료 건만 내역서를 발급할 수 있습니다." → 200 `{ path, expiresAt }`
  - Notion에 쓰지 않으므로 캐시 만료 호출 없음
  - 메서드 POST (발급은 새 토큰 생성이라 GET 캐시·프리페치 대상이 되지 않게)

## 관련 파일
- 생성: `src/lib/statements/data.ts` — `import "server-only"`, `getStatement`, 결과 타입 `StatementResult`
- 생성: `src/app/api/payments/[id]/statement-link/route.ts`
- 참고: `src/lib/payments/data.ts`(`findPaymentRecord`, Route Handler는 data.ts만 사용하는 규칙), `src/lib/notion/errors.ts`(`notionErrorResponse`·`toNotionHttpError`·`HttpMappedError`), `src/app/api/payments/[id]/route.ts`(세션 401 → `await params` 패턴), `src/lib/statements/token.ts`(T105), `src/lib/statements/view.ts`(T110)

## 착수 전 확인
- [ ] `next16-docs`: `RouteContext<"/api/payments/[id]/statement-link">`, 동적 `params` Promise (`node_modules/next/dist/docs/app/api-reference/file-conventions/route.md`)
- [ ] 정적 세그먼트 `statement-link`가 `[id]/status`와 같은 깊이에서 충돌 없는지 (v1 진행 메모 T069: 정적 세그먼트 우선 실측)

## 구현 단계
- [ ] 1. `data.ts`의 `getStatement` 작성 (결과 판별 유니온, 주석에 "실패 이유를 구분하지 않음" 명시)
- [ ] 2. 발급 Route Handler 작성, 422용 도메인 오류는 `HttpMappedError` 상속 클래스(`StatementNotAvailableError`) 또는 `apiError(..., 422)` 직접 사용 중 택1
- [ ] 3. dev 서버에서 지급완료·요청 샘플로 수동 확인

## 완료 기준
- [ ] 로그인 상태에서 지급완료 샘플 POST → 200 `{ path: "/statements/<id>?t=...", expiresAt }`
- [ ] 요청 상태 샘플 → 422, 없는 id → 404, 미인증 → 401
- [ ] `getStatement(id, "위조")` 호출 시 저장소 호출 0회 (테스트로 확인)

## 테스트 체크리스트
**Vitest (T113)** — `npx vitest run src/lib/statements/data.test.ts "src/app/api/payments/[id]/statement-link/route.test.ts"`
- [ ] 준비: `vi.mock("server-only")`, `vi.mock("@/lib/payments/data")`, `vi.mock("@/lib/auth/get-session")`, `now` 주입
- [ ] 서비스 정상: 지급완료 + 유효 토큰 → ok, 결과에 메모 없음
- [ ] 서비스 not-found(`it.each`): 위조·만료·형식 오류·id 불일치 토큰 → `findPaymentRecord` 0회 / 레코드 null / 상태 requested·approved·rejected·unknown
- [ ] 서비스 오류 전파: 저장소가 429 `APIResponseError` → throw
- [ ] 발급 API: 401(서비스 미호출) / 404 / 422 / 200 응답 형태·`path`가 `/statements/`로 시작·`expiresAt` ISO
- [ ] 발급 API Notion 오류: 429 → 503, unauthorized → 502, 원문 메시지 미노출
- [ ] 발급된 `path`의 토큰이 `verifyStatementToken`을 통과

**Playwright MCP** — 화면 연결은 T116(버튼)·T118(공개 페이지)
- (UI 없음: 서비스·API 작업)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
