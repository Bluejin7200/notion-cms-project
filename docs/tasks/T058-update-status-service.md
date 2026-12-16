# T058: 상태 변경 서버 로직(재조회 → 충돌 검사 → 전이 검사 → Notion 쓰기)을 작성

> Phase 4 | 관련 기능: F003, F004, F009 | 선행 작업: T010, T012, T014, T045, T047 | 크기: M | 상태: 완료 (2026-12-17)

## 명세
- PRD F003: 처리 직전 서버가 건을 재조회해 전이 규칙을 검사하고, 클라이언트가 보낸 `last_edited_time`과 다르면 409 "다른 곳에서 수정됨". 재조회~쓰기 사이 남은 경합은 수용.
- PRD 상태 전이 규칙: 허용되지 않은 전이(알 수 없음 포함)는 서버에서도 거부.
- PRD F004: 모든 처리 시 처리일 = KST 오늘(날짜만), 반려 시 사유(trim 값) 기록. 승인일은 별도 보존하지 않음.
- `last_edited_time` 정밀도가 분 단위이면 같은 분 안의 수정은 걸러지지 않는다 (T003 결론, PRD가 수용한 위험).

## 관련 파일
- 생성: `src/lib/payments/update-status.ts`
- 수정: `src/lib/notion/payments-repository.ts` (`updatePaymentPage` 추가), `src/lib/notion/errors.ts` (도메인 오류 매핑 추가)
- 참고: `src/lib/payments/transitions.ts`(T010), `src/lib/notion/payment-mapper.ts`의 `toStatusUpdateProperties`(T043)

## 착수 전 확인
- [x] T003 결론: `pages.update`(PATCH)는 SDK가 500·503을 재시도하지 않음(중복 쓰기 위험 없음), 429만 자동 재시도. 상태 옵션 이름은 Notion에 이미 있어야 함(없으면 `validation_error`)
- [x] `notion-api-docs`로 `pages.update` 속성 페이로드(status 옵션 이름, date `start`만, rich_text 2000자 제한) 확인
- [x] `pages.update` 응답이 갱신된 전체 페이지인지 확인 (재조회 필요 여부)

## 구현 단계
- [x] 1. 도메인 오류 클래스: `PaymentNotFoundError`(404), `PaymentConflictError`(409 "다른 곳에서 수정됨"), `PaymentTransitionError`(422 "현재 상태에서는 처리할 수 없습니다.") — `errors.ts`의 매핑에 추가
- [x] 2. `updatePaymentPage(id, properties)` — `pages.update` 호출 후 `toPaymentRecord` 반환 (429 재시도 정책은 T047과 동일)
- [x] 3. `updatePaymentStatus(input: PaymentStatusRequest & { id }, now: Date): Promise<PaymentDetail>`
- [x] 4. 순서: (1) `getPaymentRecord(id)` → null이면 NotFound (2) `record.lastEditedTime !== input.lastEditedTime` → Conflict (3) `!canTransition(record.status, input.action)` → Transition (4) `toStatusUpdateProperties({ status: getNextStatus(action), processedDate: toKstDateString(now), rejectReason })` → `updatePaymentPage` (5) `toDetail(updated, today)` 반환
- [x] 5. 승인·지급완료 처리 시 반려 사유는 건드리지 않음 (기존 값 유지)
- [x] 6. `import "server-only"`

## 완료 기준
- [x] `lastEditedTime` 불일치 시 `pages.update` 미호출 + `PaymentConflictError`
- [x] 요청 → 지급완료 입력 시 `pages.update` 미호출 + `PaymentTransitionError`
- [x] 허용 전이 시 `pages.update` 정확히 1회, 처리일이 `toKstDateString(now)`

## 테스트 체크리스트
**Vitest (T059)** — `npx vitest run src/lib/payments/update-status.test.ts`
- [x] 준비: `vi.mock("@/lib/notion/payments-repository")`(`getPaymentRecord`·`updatePaymentPage`), `server-only` 모킹
- [x] 정상(`it.each`): 요청→승인, 요청→반려, 승인→지급완료, 승인→반려 — 쓰기 페이로드의 상태 옵션 이름 확인
- [x] 불허 전이(`it.each`): 요청→지급완료, 지급완료→반려, 반려→승인, unknown→승인 → `PaymentTransitionError`, 쓰기 0회
- [x] 충돌: `lastEditedTime` 불일치 → `PaymentConflictError`, 쓰기 0회 (전이 검사보다 먼저)
- [x] 없음: `getPaymentRecord` → null → `PaymentNotFoundError`
- [x] 날짜 경계: `now = 2026-11-15T15:30:00Z` → 처리일 `"2026-11-16"`, `now = 2026-11-15T14:59:59Z` → `"2026-11-15"`
- [x] 반려 사유: trim된 값 기록, 승인 시 반려 사유 속성이 페이로드에 없음
- [x] Notion 오류: `updatePaymentPage`가 `rate_limited`·`conflict_error` throw → 그대로 전파
- [x] 반환값: 갱신된 상세(마스킹 적용)

**Playwright MCP** — 화면 연결은 T065·T067
- (UI 없음: 서버 로직)

## 변경 요약
**바뀐 파일**
- 신규 `src/lib/payments/update-status.ts`: `updatePaymentStatus(input, now)`. `server-only`
- `src/lib/notion/errors.ts`: `PaymentNotFoundError`(404)·`PaymentConflictError`(409 "다른 곳에서 수정됨")·`PaymentTransitionError`(422 "현재 상태에서는 처리할 수 없습니다.")를 `HttpMappedError` 상속으로 추가, 고정 문구 `NOTION_ERROR_MESSAGES.transition`. 기존 `toNotionHttpError`가 그대로 매핑하고 로그는 남기지 않음
- `src/lib/notion/payments-repository.ts`: `updatePaymentPage(id, properties)` — `pages.update` 1회, 부분 응답이면 한 번 더 조회(사라졌으면 null), Notion 오류는 전파
- `src/lib/notion/payment-mapper.ts`: `PageUpdateProperties` 타입 export
- 테스트: `update-status.test.ts` 23개(신규), 저장소 `updatePaymentPage` 6개, 오류 클래스 3개 — 전체 617개

**착수 전 확인 결과**
- 설치된 SDK 타입에서 `UpdatePageResponse = PageObjectResponse | PartialPageObjectResponse` 확인 → 보통은 전체 페이지라 다시 조회할 필요가 없고, 부분 응답일 때만 다시 조회
- 페이로드: status는 옵션 `name`, 처리일은 date `start`만, 반려 사유는 rich_text 1개(스키마가 2000자 상한 보장) — T043 `toStatusUpdateProperties` 그대로 사용

**결정 사항**
- 검사 순서: 없음(404) → 충돌(409) → 전이(422). 다른 곳에서 상태가 바뀌었다면 "처리 불가"보다 "다른 곳에서 수정됨"이 정확한 안내라 충돌을 먼저 본다 (테스트로 고정)
- 쓰기 후 갱신 레코드가 없으면(부분 응답 → 재조회 null) 404
- 반환 상세의 연체 판단에 쓰는 오늘도 `now`의 KST 날짜

**검증**: 충돌 검사를 빼거나 충돌·전이 검사 순서를 바꾸면 테스트가 실패하는 것을 확인한 뒤 원복

**남은 이슈**
- 실제 Notion 쓰기(옵션 이름 일치, 처리일 기록)는 Route Handler(T060) 이후 화면 E2E(T065·T067)에서 샘플로 확인
- Route Handler에서 성공 시 `expirePaymentsCache()` 호출은 T060
