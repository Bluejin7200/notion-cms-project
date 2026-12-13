# T004: 서버 전용 환경변수 스키마를 만들어 Notion 토큰이 클라이언트에 섞이지 않게 함

> Phase 0 | 관련 기능: F009 | 선행 작업: T001, T002 | 크기: S | 상태: 완료 ✅

## 명세
- PRD "기술 스택 > 환경변수": 서버 전용 `NOTION_TOKEN`, `NOTION_DATA_SOURCE_ID`를 서버 전용 Zod 스키마로 검증, `.env.example`에 추가, `NEXT_PUBLIC_` 금지.
- `src/lib/env.ts`는 공개 변수 전용이며 `src/config/site.ts`를 통해 클라이언트에서도 import된다 → **수정하지 않는다**.
- 토큰이 없는 환경(CI, 토큰 미설정 로컬)에서도 `next build`가 모듈 로드만으로 실패하지 않도록 **지연 평가**(`getServerEnv()` 호출 시점 검증)로 만든다.

## 관련 파일
- 생성: `src/lib/env.server.ts`
- 수정: `.env.example`, `README.md` ("Notion 연동 환경변수 (구현 예정)" 표 문구)
- 참고: `src/lib/env.ts` (Zod 스키마 패턴), `src/lib/auth/session.ts` (`SESSION_SECRET` 처리 방식)

## 착수 전 확인
- [x] T002 결론의 `server-only` 사용 방법 확인
- [x] `next16-docs`로 서버 환경변수 접근 방식(`process.env` 런타임 참조) 확인

## 구현 단계
- [x] 1. `src/lib/env.server.ts` 첫 줄 `import "server-only"`
- [x] 2. `serverEnvSchema = z.object({ NOTION_TOKEN: z.string().trim().min(1, "..."), NOTION_DATA_SOURCE_ID: z.string().trim().min(1, "...") })` (한국어 오류 메시지)
- [x] 3. `getServerEnv()`: 처음 호출 시 `safeParse(process.env)` → 실패 시 누락 변수 이름만 담은 한국어 `Error` (값은 출력하지 않음), 성공 시 결과 메모이즈. 테스트용 `parseServerEnv(source)` 순수 함수 분리
- [x] 4. `.env.example`에 두 변수와 한국어 설명 추가 (`SESSION_SECRET` 주석 형식 따름, "서버 전용 — NEXT_PUBLIC_ 금지")
- [x] 5. README 환경변수 표의 "구현 예정" 제거, `src/lib/env.server.ts` 위치 안내

## 완료 기준
- [x] `getServerEnv()`가 `NOTION_TOKEN` 누락 시 "NOTION_TOKEN" 이름이 포함된 한국어 오류를 던지고 토큰 값은 메시지에 없음
- [x] `import "@/lib/env.server"`만으로는 오류가 나지 않음 (지연 평가)
- [x] `Grep "NOTION_" src/lib/env.ts` 0건, `Grep "NEXT_PUBLIC_NOTION" .` 0건
- [x] `.env.example`에 두 변수가 빈 값으로 존재

## 테스트 체크리스트
**Vitest (T005)** — `npx vitest run src/lib/env.server.test.ts`
- [x] 준비: `vi.mock("server-only", () => ({}))` **필요** (T004에서 확인: 모킹 없이 import하면 throw)
- [x] 정상: 두 값이 있으면 trim된 값 반환
- [x] 실패: `NOTION_TOKEN` 누락 → 오류 메시지에 변수 이름 포함
- [x] 실패: `NOTION_DATA_SOURCE_ID` 빈 문자열·공백만 → 오류
- [x] 실패: 둘 다 누락 → 두 이름 모두 메시지에 포함
- [x] 보안: 오류 메시지에 입력 토큰 값이 포함되지 않음
- [x] 지연 평가: 모듈 import 시점에는 throw하지 않음 (`vi.resetModules` 후 동적 import)

**Playwright MCP** — 해당 없음
- (UI 없음: 서버 설정 모듈)

## 완료 보고 시 안내 (2026-12-12 사용자 요청)
- [x] 다음 작업이 T006이면 완료 보고에 **Notion 사전 세팅 가이드**를 함께 안내한다: DB "지급 요청" 생성과 속성 12개(이름·타입), 상태(status) 옵션 4개와 기본값 "요청" 설정, 통합(integration) 생성·토큰 발급, DB를 통합에 공유, DB ID·data source ID 확인 방법(T003 결론), `.env.local` 작성 위치. 토큰 값은 대화에 붙여 넣지 말고 `.env.local`에 직접 입력하도록 안내

## 변경 요약
- **생성** `src/lib/env.server.ts`: `import "server-only"`, `serverEnvSchema`(trim 후 1자 이상, 누락·빈 값 각각 한국어 메시지), `parseServerEnv(source)` 순수 함수, `getServerEnv()` 지연 평가 + 메모이즈. 오류는 `서버 환경변수 설정이 올바르지 않습니다: NOTION_TOKEN, ...` 형태로 변수 이름만 포함
- **수정** `.env.example`: `NOTION_TOKEN`·`NOTION_DATA_SOURCE_ID` 빈 값 + 서버 전용 주석
- **수정** `README.md`: "Notion 연동 환경변수" 제목에서 "구현 예정" 제거, `env.server.ts` 검증·지연 평가 안내, 스타터킷 환경변수 절에 서버 전용 스키마 위치 추가
- **확인**: `src/lib/env.ts`에 `NOTION_` 0건, `NEXT_PUBLIC_NOTION`은 금지 규칙 문서에만 존재(코드 0건). `tsc --noEmit`·lint·`npm test`(66개) 통과. 임시 테스트로 trim·누락 메시지·값 미노출, `server-only` 미모킹 시 import throw 확인 후 삭제(정식 테스트는 T005)
- **T005** `src/lib/env.server.test.ts` 10개: 정상 trim, 다른 변수 제외, `NOTION_TOKEN` 누락·공백만, `NOTION_DATA_SOURCE_ID` 빈 문자열·공백만, 둘 다 누락, 토큰 값 미노출, import 시점 미평가(`vi.resetModules` 후 동적 import + `vi.stubEnv`), `process.env` 읽기·메모이즈. 기본(Asia/Seoul)·`TZ=UTC` 모두 통과, 전체 76개 통과
- **남은 이슈**: 없음. `getServerEnv()` 사용처는 T041(Notion 클라이언트)
