# T027: 지급 요청 상세 API `GET /api/payments/[id]`를 만들어 마스킹된 상세를 캐시 없이 반환

> Phase 2 | 관련 기능: F002, F008 | 선행 작업: T014, T023 | 크기: S | 상태: 완료

## 명세
- PRD F002: 전체 속성, 증빙 판정, 반려 사유, 처리일, 메모. PRD F008: 상세에만 마스킹 계좌 + 경고 플래그.
- PRD "캐시·반영 정책": 상세는 캐시하지 않음 (항상 최신).
- PRD 사용자 여정: 없는 건 → 상세 페이지 안에서 오류 안내 → API는 404 "지급 요청을 찾을 수 없습니다."

## 관련 파일
- 생성: `src/app/api/payments/[id]/route.ts`
- 참고: `src/app/api/payments/route.ts`(T025), `src/lib/payments/views.ts`의 `toDetail`

## 착수 전 확인
- [x] T002 결론(ROADMAP 진행 메모): 두 번째 인수 `{ params }`는 Promise → `const { id } = await params`, 타입은 `RouteContext<"/api/payments/[id]">`

## 구현 단계
- [x] 1. `getSession()` 없으면 401
- [x] 2. `const { id } = await params` (T002 결론에 맞춤)
- [x] 3. `findPaymentRecord(id)` → `null`이면 `apiError("지급 요청을 찾을 수 없습니다.", 404)`
- [x] 4. `toDetail(record, toKstDateString(new Date()))` 반환 (원문 `account` 대신 마스킹 결과만)

## 완료 기준
- [x] 존재 ID → 200, 응답 `account`가 마스킹 값 또는 `"(가려짐)"`, `accountMaskWarning` 포함
- [x] 없는 ID → 404 `{ message: "지급 요청을 찾을 수 없습니다." }`
- [x] 미인증 → 401

## 테스트 체크리스트
**Vitest (T028)** — `npx vitest run "src/app/api/payments/[id]/route.test.ts"` (경로의 `[]` 때문에 따옴표 사용)
- [x] 준비: 세션·`data.ts` 모킹, `params`를 `Promise.resolve({ id })`로 전달
- [x] 인증 없음 → 401
- [x] 없는 ID → 404 + 메시지
- [x] 정상: 마스킹 형식 계좌 → 그대로, `accountMaskWarning: false`
- [x] 보안: 비마스킹 계좌 → `"(가려짐)"` + `true`, 응답 JSON 문자열에 원문 계좌번호가 없음
- [x] 증빙 판정: valid·invalid·none 각각, 연체 여부
- [x] `lastEditedTime` 포함

**Playwright MCP** — 화면 연결은 T036에서 확인
- (UI 없음: API 단독 작업)

## 변경 요약
- **생성**: `src/app/api/payments/[id]/route.ts` — `GET(_request, { params }: RouteContext<"/api/payments/[id]">)`: `getSession()` 없으면 401 → `const { id } = await params` → `findPaymentRecord(id)`가 `null`이면 404 "지급 요청을 찾을 수 없습니다." → `NextResponse.json<PaymentDetail>(toDetail(record, toKstDateString(new Date())))`
- **결정**
  - 착수 전 확인: ROADMAP 진행 메모 T002 결론(params는 Promise, 전역 `RouteContext` 타입) 그대로 적용. `RouteContext`는 `next typegen`(또는 dev/build)이 만드는 `.next/types`에서 오므로 `tsc` 전에 타입 생성 필요
  - 캐시 설정 추가 없음 (Route Handler 기본 비캐시 + 세션 쿠키 읽기). 데이터 소스 오류 매핑은 T051
  - 계좌·증빙 변환은 `toDetail`에 위임 — 원본 `evidenceUrl` 키와 비마스킹 원문은 응답에 없음
- **검증**: dev 서버(확인 후 종료)에서 완료 기준 확인 — 미인증 401, 없는 ID 404 `{ message: "지급 요청을 찾을 수 없습니다." }`, 목록 30건 ID 모두 상세 200, 비마스킹 1건 `"(가려짐)"`·`accountMaskWarning: true`, 증빙 valid·invalid·none 모두 등장, 연체 4건, `lastEditedTime` 누락 0. ESLint·`tsc --noEmit` 통과
- **T028 테스트 (2026-12-16)**: `src/app/api/payments/[id]/route.test.ts` 13개 통과 (전체 382개). 명세 케이스 외에 params id 전달, 빈 계좌, `evidenceUrl` 키 부재, `javascript:` 원문 미노출, 오늘=예정일 비연체, 반려 비연체, UTC 전날 시각의 KST 판단 추가
- **남은 이슈**: 없음. 호출 함수는 T029, 화면 연결 확인은 T036
