# T041: 서버 전용 Notion 클라이언트를 지연 생성 싱글톤으로 작성

> Phase 3 | 관련 기능: F009 | 선행 작업: T003, T004 | 크기: S | 상태: 완료 (2026-12-17)

## 명세
- PRD 기술 스택: `@notionhq/client` ^5.31, `notionVersion: "2026-03-11"`, 토큰은 서버 전용.
- 토큰 없는 빌드가 실패하지 않도록 모듈 로드가 아니라 첫 호출 시점에 생성한다 (T004 `getServerEnv()` 지연 평가와 같은 이유).
- SDK 재시도·타임아웃 옵션은 T003 결론을 따른다 `[확인 필요]`.

## 관련 파일
- 생성: `src/lib/notion/client.ts`
- 참고: `src/lib/env.server.ts`(T004)

## 착수 전 확인
- [x] T003 결론: `new Client({ auth, notionVersion: "2026-03-11" })` — SDK 기본값이 `2025-09-03`이라 `notionVersion` 생략 금지. 재시도는 SDK 기본값(`maxRetries: 2`) 사용
- [x] `notion-api-docs`로 `new Client({ auth, notionVersion, ... })` 옵션(재시도·타임아웃·로그 레벨) 확인

## 구현 단계
- [x] 1. 첫 줄 `import "server-only"`
- [x] 2. `NOTION_VERSION = "2026-03-11"` 상수
- [x] 3. `getNotionClient(): Client` — 모듈 변수에 캐시, 없으면 `new Client({ auth: getServerEnv().NOTION_TOKEN, notionVersion: NOTION_VERSION })`
- [x] 4. SDK 로그 레벨이 토큰을 출력하지 않는지 확인 (기본 로거 사용 시 요청 헤더 미출력 확인)
- [x] 5. `getDataSourceId()` — `getServerEnv().NOTION_DATA_SOURCE_ID` 반환

## 완료 기준
- [x] `getNotionClient()` 두 번 호출 시 같은 인스턴스
- [x] 모듈 import만으로는 `Client` 생성·환경변수 검증이 일어나지 않음
- [x] `Grep "NOTION_TOKEN" src --glob "!**/env.server*"` 결과가 이 파일 외 0건

## 테스트 체크리스트
**Vitest (T042)** — `npx vitest run src/lib/notion/client.test.ts`
- [x] 준비: `vi.mock("@notionhq/client")`로 `Client` 생성자 스파이, `vi.mock("server-only", () => ({}))`, 환경변수 주입(`vi.stubEnv`)
- [x] 정상: 생성자에 `auth`·`notionVersion: "2026-03-11"` 전달
- [x] 싱글톤: 두 번 호출 시 생성자 1회
- [x] 지연 평가: import 직후 생성자 0회
- [x] 실패: `NOTION_TOKEN` 없음 → `getNotionClient()`가 한국어 오류, 생성자 미호출

**Playwright MCP** — 해당 없음
- (UI 없음: 서버 모듈)

## 변경 요약

**바뀐 파일**
- 생성 `src/lib/notion/client.ts`: `import "server-only"`, `NOTION_VERSION = "2026-03-11"`, `getNotionClient()`(모듈 변수 `??=` 지연 생성 싱글톤), `getDataSourceId()`
- 생성 `src/lib/notion/client.test.ts` (T042): 8개 — 생성자 인자, 싱글톤, import 시 미생성, 토큰 없이 import 성공, 토큰 누락 한국어 오류·생성자 미호출, 오류에 토큰 값 없음, data source ID trim, ID 조회 시 클라이언트 미생성

**결정 사항 (설치된 SDK 5.35.0 소스로 확인, `build/src/Client.js`·`constants.js`·`logging.js`)**
- 옵션은 `auth`·`notionVersion`만 전달하고 나머지는 SDK 기본값: 재시도 `maxRetries` 2(초기 1초, 최대 60초 대기, 429·5xx), `timeoutMs` 60000, `logLevel` WARN
- 토큰 로그: SDK 로그는 `method`·`path`·`code`·`message`·`request_id`만 담고 `authorization` 헤더는 어느 레벨에서도 출력 안 함. 실패 응답 본문은 DEBUG에서만 출력 → `logLevel` DEBUG 금지를 주석에 명시
- 테스트는 `vi.hoisted` 스파이 + `vi.mock("@notionhq/client")` 클래스 대체, 모듈 메모이즈는 `vi.resetModules()`로 초기화

**검증**
- `npx vitest run src/lib/notion/client.test.ts` 8개 통과, 전체 469개 통과, `npm run lint`·`tsc --noEmit` 통과
- `NOTION_TOKEN` grep(env.server 제외): `client.ts`와 그 테스트(`vi.stubEnv`)만
- `"use client"` 파일의 `lib/notion` import 0건
- 실제 API 1회 확인(`.env.local`, 같은 옵션): `dataSources.retrieve` 속성 12개, `dataSources.query` 정상 응답 — `notionVersion` 2026-03-11 수용 확인

**남은 이슈**: 없음

