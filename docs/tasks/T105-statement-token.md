# T105: 세션 서명 함수를 공용 모듈로 추출하고 지급 내역서 서명 토큰 발급·검증을 만든다

> Phase 7 | 관련 기능: F014, F015 (F010 수정) | 선행 작업: T101 | 크기: M | 상태: 완료

## 명세
- 공개 내역서(F014)와 PDF(F015)는 로그인 없이 접근하므로 링크 자체가 권한이다. 링크의 `t` 값 = 페이지 id와 만료 시각을 HMAC-SHA256으로 서명한 토큰.
- 형식 (ROADMAP 가정 3·4): `base64url(JSON { v: 1, id, exp }) + "." + base64url(HMAC-SHA256("statement:v1:" + payload))`. `exp`는 Unix 초, 기본 30일 (T101 확정값 사용).
- 서명 키: `SESSION_SECRET` 재사용 (T101에서 `STATEMENT_LINK_SECRET`으로 바뀌면 서버 전용 변수로 추가 — `src/lib/env.ts`에는 넣지 않고 `signing.ts`에서 `process.env`를 직접 읽거나 `src/lib/env.server.ts` 스키마에 선택 항목으로 추가, `.env.example` 갱신).
- 세션 쿠키와 교차 사용 방지: 용도 접두사가 서명 대상에 들어가므로 세션 쿠키 값은 토큰 검증을 통과하지 못한다 (반대도 같음).
- 검증 실패 이유는 외부로 구분하지 않는다 (`null` 하나로 반환) — 존재 여부·만료 여부를 노출하지 않기 위해.
- `session.ts` 리팩터는 **동작 변경 없음**: 기존 `getSecret`(운영에서 32자 미만이면 오류, 개발은 기본 키), `sign`, 길이 확인 후 `timingSafeEqual`을 `signing.ts`로 옮기고 `session.ts`가 import. `proxy.ts`는 `session.ts`를 그대로 사용.

## 관련 파일
- 생성: `src/lib/auth/signing.ts` — `signValue(value: string): string`, `verifySignature(value: string, signature: string): boolean` (상수 시간), 비밀값 조회
- 수정: `src/lib/auth/session.ts` — 내부 `getSecret`·`sign`·비교 로직을 `signing.ts` 호출로 교체 (공개 함수 시그니처 유지)
- 생성: `src/lib/statements/token.ts` — `import "server-only"`, `STATEMENT_LINK_MAX_AGE`(초), `createStatementToken(id, now = Date.now(), maxAge?) → { token, expiresAt }`, `verifyStatementToken(token, id, now = Date.now()) → { id, exp } | null`, `buildStatementPath(id, token)` → `/statements/<encodeURIComponent(id)>?t=<token>`
- 참고: `src/lib/auth/session.ts`(현재 서명·검증 구현), `src/lib/auth/session.test.ts`(기존 테스트 — 수정하지 않고 통과해야 함), `src/proxy.ts`(session 사용처)

## 착수 전 확인
- [x] `next16-docs`: `src/proxy.ts`가 Node 런타임에서 실행되는지(`node:crypto` import 유지 가능) — `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`
- [x] `signing.ts`에 `server-only`를 넣으면 `proxy.ts` 번들에서 문제가 없는지 확인. 문제가 있으면 `session.ts`처럼 `node:crypto`만으로 서버 전용 유지 (현재 `session.ts`는 `server-only` 없이 사용 중)

## 구현 단계
- [x] 1. `signing.ts` 작성 (주석에 용도 접두사 규칙 설명)
- [x] 2. `session.ts`를 `signing.ts` 사용으로 교체 → `npx vitest run src/lib/auth/session.test.ts` 통과 확인 (테스트 파일 수정 금지)
- [x] 3. `token.ts`: Zod 스키마 `{ v: z.literal(1), id: z.string().min(1), exp: z.number().int() }`, 형식 검사(점 1개·빈 부분 없음) → 서명 비교 → JSON 파싱 → 스키마 → `exp * 1000 <= now`이면 `null` → `id` 불일치 `null`
- [x] 4. `createStatementToken`의 `expiresAt`은 ISO 문자열로 반환 (발급 API 응답·화면 표시용)
- [x] 5. T101에서 별도 비밀값으로 결정된 경우에만 서버 전용 환경변수·`.env.example` 반영

## 완료 기준
- [x] `verifyStatementToken(createStatementToken("abc", now).token, "abc", now)`가 `{ id: "abc", exp }` 반환
- [x] 페이로드·서명 1글자 변조, 만료, 다른 id, 세션 쿠키 값 → 모두 `null`
- [x] 기존 `src/lib/auth/session.test.ts`를 수정하지 않고 통과, 로그인·proxy 동작 변화 없음
- [x] `src/lib/env.ts`에 서버 전용 값을 추가하지 않음 (Grep 확인)

## 테스트 체크리스트
**Vitest (T106)** — `npx vitest run src/lib/auth/signing.test.ts src/lib/statements/token.test.ts src/lib/auth/session.test.ts`
- [x] 준비: `vi.mock("server-only", () => ({}))`, `now` 주입, `vi.stubEnv("SESSION_SECRET", ...)`
- [x] 정상: 발급 → 검증 통과, `expiresAt` = now + 30일
- [x] 경계값: `exp * 1000 === now` → null, `now - 1ms` → 통과, `maxAge` 0
- [x] 변조(`it.each`): 페이로드 1글자, 서명 1글자, 서명 길이 다름, 다른 키로 서명
- [x] 형식 오류(`it.each`): 빈 문자열, `undefined`, 점 없음, 점 2개, base64url 아님, JSON 아님, `v: 2`, `id` 빈 문자열, `exp` 문자열
- [x] id 불일치: 토큰 id `A`, 경로 id `B` → null
- [x] 교차 사용: `encodeSession(...)` 값을 토큰으로 검증 → null, 토큰을 `decodeSession`에 → null
- [x] 키 변경: 발급 후 `SESSION_SECRET` 변경 → null
- [x] 운영 환경 키 없음: `NODE_ENV=production`·키 없음 → 발급 시 오류 (기존 세션 규칙과 같음)
- [x] `buildStatementPath`: id·토큰 인코딩
- [x] 회귀: 기존 `session.test.ts` 전부 통과

**Playwright MCP** — 화면 연결은 T116·T118 (세션 회귀는 Phase 7 회귀 1~3)
- (UI 없음: 서버 유틸 작업)

## 변경 요약
- 생성 `src/lib/auth/signing.ts`: `getSigningSecret`(기존 `getSecret` 규칙 그대로), `signValue`, `verifySignature`(길이 확인 후 `timingSafeEqual`)
- 수정 `src/lib/auth/session.ts`: 내부 서명·비교를 `signing.ts` 호출로 교체, 공개 함수·쿠키 형식 변화 없음(세션은 접두사 없이 서명). 기존 `session.test.ts` 24개 무수정 통과, 리팩터 전 발급 쿠키도 그대로 유효
- 생성 `src/lib/statements/token.ts`(`server-only`): `STATEMENT_LINK_MAX_AGE`(30일), `createStatementToken(id, now, maxAge) → { token, expiresAt(ISO) }`, `verifyStatementToken(token, id, now) → { id, exp } | null`(형식 → 서명 → 페이로드 Zod → 만료 → id 순), `buildStatementPath`
- 결정: `signing.ts`에는 `server-only`를 넣지 않음 — Proxy는 Next 16에서 Node 런타임 기본(`node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md` Runtime 절)이고 `session.ts`가 proxy·로그인 페이지에서도 쓰여 기존처럼 `node:crypto`로 서버 전용 유지. 토큰 모듈에만 `server-only`
- 서명 키는 `SESSION_SECRET` 재사용(PRD 결정 10)이라 환경변수·`.env.example` 변경 없음, `src/lib/env.ts` 변경 없음
- 테스트(T106): `signing.test.ts` 11개, `token.test.ts` 31개, 전체 727개 통과
- 회귀(dev 서버): 미인증 `/dashboard/payments` → `/login?next=...`, 로그인 후 `/dashboard` 200, 로그인 상태 `/login` → `/dashboard`, 위조 쿠키 → 리다이렉트 + 쿠키 삭제
