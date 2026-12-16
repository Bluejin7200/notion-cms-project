# T025: 지급 요청 목록 API `GET /api/payments`를 만들어 검색·필터·페이징 결과를 반환

> Phase 2 | 관련 기능: F001, F007 | 선행 작업: T014, T016, T023 | 크기: S | 상태: 완료

## 명세
- PRD F001: 서버가 전체 조회 후 검색·필터·정렬·페이징, `{ items, total, page, pageSize }` 반환. PRD F008: 목록 응답에 계좌 없음.
- `src/proxy.ts` matcher가 `/api`를 포함하지 않는다 → **Route Handler에서 직접 `getSession()` 확인**.
- 이 단계의 데이터 소스는 목업(`data.ts`). Notion 오류 매핑은 T051에서 추가.

## 관련 파일
- 생성: `src/app/api/payments/route.ts`
- 참고: `src/app/api/orders/route.ts`, `src/lib/api/response.ts`, `src/lib/auth/get-session.ts`

## 착수 전 확인
- [x] `next16-docs`로 Route Handler GET 기본 캐시 동작·`NextRequest.nextUrl.searchParams` 확인 (T002 결론 참고)

## 구현 단계
- [x] 1. `getSession()` 없으면 `apiError("로그인이 필요합니다.", 401)`
- [x] 2. `Object.fromEntries(searchParams)` → `paymentsQuerySchema.safeParse` 실패 시 첫 이슈 메시지로 400
- [x] 3. `listPaymentRecords()` → `queryPayments(query, records, toKstDateString(new Date()))` → `NextResponse.json`
- [x] 4. 응답이 Route Handler 캐시에 남지 않는지 확인 (T002 결론에 따라 필요 시 동적 처리)

## 완료 기준
- [x] 로그인 상태에서 `GET /api/payments?status=approved`가 승인 건만 `{ items, total, page, pageSize }`로 반환
- [x] 미인증 `GET /api/payments` → 401 `{ message: "로그인이 필요합니다." }`
- [x] `GET /api/payments?page=0` → 400

## 테스트 체크리스트
**Vitest (T026)** — `npx vitest run src/app/api/payments/route.test.ts`
- [x] 준비: `vi.mock("@/lib/auth/get-session")`, `vi.mock("@/lib/payments/data")`(픽스처 레코드), `server-only` 모킹
- [x] 인증 없음 → 401, 데이터 함수 미호출
- [x] 잘못된 입력: `status=foo`, `page=0`, `pageSize=100`, `overdue=yes` → 400 + 한국어 메시지 (`it.each`)
- [x] 정상: 응답 형태 `{ items, total, page, pageSize }`, 기본 `page=1·pageSize=10`
- [x] 정상: `overdue=true` → 연체 건만, `q=acme` → 대소문자 무시 일치
- [x] 보안: 모든 `items`에 `account` 키 없음

**Playwright MCP** — 화면 연결은 T034에서 확인
- (UI 없음: API 단독 작업)

## 변경 요약
- **생성**: `src/app/api/payments/route.ts` — `GET`: `getSession()` 없으면 401 → `paymentsQuerySchema.safeParse(Object.fromEntries(searchParams))` 실패 시 첫 이슈 메시지로 400 → `listPaymentRecords()` → `queryPayments(query, records, toKstDateString(new Date()))` → `NextResponse.json<PaymentsResponse>`
- **결정**
  - 착수 전 확인: T002 결론과 `node_modules/next/dist/docs/app/getting-started/route-handlers.md` "Route Handlers are not cached by default" 재확인 → `dynamic` 등 추가 설정 없음. 60초 태그 캐시는 T049에서 데이터 계층에 적용
  - 명세 3단계의 `toListItem` 변환은 `queryPayments`가 이미 수행 → Route Handler에서 다시 호출하지 않음
  - 오류는 `apiError`(기본 400) 재사용, 데이터 소스 오류 매핑은 T051
- **검증**: dev 서버(3123 포트, 확인 후 종료)에서 완료 기준 확인 — 미인증 401 `{ message: "로그인이 필요합니다." }`, 로그인 후 `status=approved` 8건 모두 승인·`account` 키 없음, `page=0` 400 "페이지는 1 이상이어야 합니다.", 기본 조회 30건·page 1·pageSize 10, `overdue=true` 요청 2·승인 2. ESLint·`tsc --noEmit` 통과
- **참고**: 데모 로그인 API는 `remember`(boolean)도 필수 — 수동 curl 확인 시 `{"email","password","remember":false}`로 보낼 것
- **남은 이슈**: 없음. 클라이언트 호출 함수는 T029, 화면 연결 확인은 T034
- **T026 테스트 (2026-12-16)**: `src/app/api/payments/route.test.ts` 16개 통과 (전체 369개). `get-session`·`data` 모킹, `Date`만 가짜 타이머로 KST 2026-11-15 고정. 명세 케이스 외에 `status=unknown`·`page=abc`·`overdue=false`·검색어 101자 400, 조건 조합, page=2 추가
