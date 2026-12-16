# T045: Notion API 오류를 사용자에게 안전한 HTTP 응답(상태·한국어 메시지)으로 매핑

> Phase 3 | 관련 기능: F009 | 선행 작업: T003 | 크기: S | 상태: 완료

## 명세
- PRD 사용자 여정: Notion 조회 실패 → 오류 안내 + 재시도. PRD 상세: 실패(전이 불가·수정 충돌·Notion 오류) 구분 안내.
- 오류 메시지에 토큰·data source ID·내부 스택을 노출하지 않는다 (공개 저장소·데모 로그인).
- 통합 공유 누락(401·403)은 사용자 잘못이 아니므로 502로 응답하고 서버 로그에 점검 안내를 남긴다.
- 오류 코드 이름·판별 유틸은 T003 결론을 따른다 `[확인 필요]`.

## 관련 파일
- 생성: `src/lib/notion/errors.ts`
- 참고: `src/lib/api/response.ts`(`apiError`)

## 착수 전 확인
- [x] T003 결론: 판별은 `isNotionClientError`·`APIResponseError.isAPIResponseError`·`APIErrorCode`. `bad_gateway`·`database_connection_unavailable` 등은 SDK enum에 없어 `UnknownHTTPResponseError`로 오므로 `error.status`(502·503·504)로도 분기. 타임아웃은 `RequestTimeoutError`(`ClientErrorCode`). Notion `conflict_error`는 앱의 "다른 곳에서 수정됨 409"와 구분
- [x] `notion-api-docs`로 `APIResponseError`·`isNotionClientError`·`APIErrorCode`·`ClientErrorCode`(타임아웃) 확인

## 구현 단계
- [x] 1. `toNotionHttpError(error: unknown): { status: number; message: string }`
- [x] 2. 매핑: `object_not_found`·`validation_error`(잘못된 ID 형식) → 404 "지급 요청을 찾을 수 없습니다." / `rate_limited` → 503 "요청이 많아 잠시 후 다시 시도해 주세요." / `unauthorized`·`restricted_resource` → 502 "Notion 연결을 확인해 주세요." / `conflict_error` → 409 "다른 곳에서 수정됨" / 5xx·타임아웃·기타 → 502 "Notion 조회에 실패했습니다."
- [x] 3. `console.error("[notion]", code, status)` — 코드·상태만 기록, 401·403은 "통합 공유와 NOTION_TOKEN을 확인하세요" 안내 추가
- [x] 4. 도메인 오류(`ConflictError`·`TransitionError`·`NotFoundError`)는 T058에서 정의 후 같은 함수에서 처리하도록 확장 포인트 마련
- [x] 5. `notionErrorResponse(error)` = `apiError(message, status)` 편의 함수

## 완료 기준
- [x] `object_not_found` → 404, `rate_limited` → 503, `unauthorized` → 502, 일반 `Error` → 502
- [x] 반환 메시지에 `NOTION_TOKEN`·ID·원문 오류 메시지가 포함되지 않음

## 테스트 체크리스트
**Vitest (T046)** — `npx vitest run src/lib/notion/errors.test.ts`
- [x] 표 기반(`it.each`): 401 `unauthorized`, 403 `restricted_resource`, 404 `object_not_found`, 400 `validation_error`, 409 `conflict_error`, 429 `rate_limited`, 500·502·503 → 기대 `{ status, message }`
- [x] 타임아웃(`ClientErrorCode.RequestTimeout` 등) → 502
- [x] 알 수 없는 값(`"문자열"`, `null`, 일반 `Error`) → 502
- [x] 보안: 원문 오류 메시지에 토큰 형태 문자열이 있어도 반환 메시지에 없음
- [x] 로그: `console.error` 호출 인수에 원문 메시지·토큰 없음

**Playwright MCP** — 오류 화면은 Phase 3 회귀 7번에서 확인
- (UI 없음: 서버 유틸)

## 변경 요약
- 생성: `src/lib/notion/errors.ts`(server-only), `src/lib/notion/errors.test.ts`(T046, 29개, 전체 526개 통과)
- `toNotionHttpError(error: unknown)` → `{ status, message }`, `notionErrorResponse(error)` = `apiError(message, status)`
- 매핑: `object_not_found`·`validation_error`·`InvalidPathParameterError` → 404 / `rate_limited` → 503 / `unauthorized`·`restricted_resource` → 502 / `conflict_error` → 409 / 그 밖의 코드·5xx·`UnknownHTTPResponseError`(SDK enum에 없는 `bad_gateway` 등)·타임아웃·Notion과 무관한 값 → 502
- 확장 포인트: 추상 클래스 `HttpMappedError`(`status` 필드). T058의 `ConflictError`·`TransitionError`·`NotFoundError`가 상속하면 같은 함수에서 그대로 처리된다. 메시지가 그대로 노출되므로 고정 문구만 쓸 것
- 로그: `console.error("[notion]", code, status)`. 401·403에는 "통합 공유와 NOTION_TOKEN을 확인하세요"를 덧붙이고, Notion과 무관한 오류는 이름만 남긴다 (원문 메시지·본문·헤더는 기록하지 않음)
- 판별 유틸은 설치된 SDK 5.35의 `errors.d.ts`·`errors.js`로 확인 (`isNotionClientError`는 `instanceof` 기반이라 `code`를 흉내 낸 일반 객체는 502)
- 남은 이슈: `validation_error`는 쓰기(T058 `pages.update`) 페이로드 오류일 때도 404로 안내된다. 명세대로 두었으며 T058에서 쓰기 경로에 따로 처리할지 검토
