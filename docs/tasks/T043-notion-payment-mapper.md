# T043: Notion 속성 이름 상수와 Notion 페이지 → PaymentRecord 변환 함수를 타입 안전하게 작성

> Phase 3 | 관련 기능: F001, F002, F007, F008, F009 | 선행 작업: T003, T008 | 크기: M | 상태: 완료 (2026-12-17)

## 명세
- PRD 데이터 모델 12개 속성 + 페이지 메타 `last_edited_time`을 `PaymentRecord`로 변환한다.
- PRD: 상태 옵션 이름이 4개와 다르면 "알 수 없음". 지급 예정일 빈 값 허용. 금액은 원 단위 정수.
- 속성 이름이 Notion에서 바뀌는 위험에 대비해 이름은 한 파일에 상수로 둔다. 타입 가드 실패 시 빈 값 + 서버 경고 로그 (`any` 금지).
- 변환 결과의 마스킹·증빙 판정은 하지 않는다 (T014 `views.ts`가 담당). `PaymentRecord.account`는 서버 내부에만 존재.

## 관련 파일
- 생성: `src/lib/notion/payment-schema.ts`, `src/lib/notion/payment-mapper.ts`
- 참고: `src/lib/payments/types.ts`(T008), `node_modules/@notionhq/client` 타입 정의(`PageObjectResponse`)

## 착수 전 확인
- [x] T003 결론: `isFullPage()`로 부분 응답 제외, 쓰기 페이로드는 상태 `{ status: { name } }`(옵션은 Notion에 이미 존재해야 함)·처리일 `{ date: { start: "YYYY-MM-DD" } }`·반려 사유 rich_text 항목 1개(2000자 이하)·비우기 `[]`
- [x] `notion-api-docs`로 2026-03-11 버전의 속성 값 구조(title·rich_text·number·date·status·select·url) 확인
- [x] 부분 응답(`PartialPageObjectResponse`)과 전체 응답 판별 유틸(`isFullPage`) 확인

## 구현 단계
- [x] 1. `PAYMENT_PROPERTY_NAMES` = `{ title: "제목", requester: "요청자", payee: "수령처", account: "계좌", amount: "금액", dueDate: "지급 예정일", status: "상태", category: "분류", evidence: "증빙", rejectReason: "반려 사유", processedDate: "처리일", memo: "메모" } as const`
- [x] 2. 속성 타입별 읽기 함수: `readTitle`, `readRichText`(`plain_text` 결합), `readNumber`(null 허용, 정수 아님 → 반올림 여부 결정), `readDate`(`start`의 앞 10자리, datetime이면 KST 날짜로 변환 여부 결정 `[확인 필요]`), `readStatusName`, `readSelectName`, `readUrl`
- [x] 3. 각 함수는 속성이 없거나 타입이 다르면 빈 값 반환 + `console.warn("[notion] 속성 타입 불일치: <속성명>")` (값은 로그에 넣지 않음)
- [x] 4. `toStatusCode(name): PaymentStatusOrUnknown` — `NOTION_STATUS_NAMES` 역매핑, 불일치 시 `"unknown"` + 경고
- [x] 5. `toPaymentRecord(page: PageObjectResponse): PaymentRecord` — `id`, `last_edited_time` 보존
- [x] 6. 쓰기용 `toStatusUpdateProperties({ status, processedDate, rejectReason? })` — 상태 옵션 이름·date·rich_text 페이로드 (T058에서 사용, 형식은 T003 결론)

## 완료 기준
- [x] 정상 픽스처 페이지가 12개 필드 + `lastEditedTime`이 채워진 `PaymentRecord`로 변환
- [x] 상태 이름 `"보류"` → `status: "unknown"` + 경고 로그 1회
- [x] 두 파일에 `any`·`as unknown as` 없음, `npx tsc --noEmit` 통과

## 테스트 체크리스트
**Vitest (T044)** — `npx vitest run src/lib/notion/payment-mapper.test.ts`
- [x] 준비: 테스트 파일 안에 `PageObjectResponse` 형태 픽스처 빌더, `console.warn` 스파이
- [x] 정상: 전체 속성 변환, rich_text 여러 조각 결합, `lastEditedTime` 보존
- [x] 속성 누락: "메모" 속성 자체가 없음 → `memo: ""` + 경고
- [x] 빈 값: 금액 null, 지급 예정일 null, 분류 null, 증빙 null, 빈 rich_text 배열
- [x] 예상 밖 타입: "금액"이 rich_text로 옴 → `amount: null` + 경고
- [x] 알 수 없는 옵션: 상태 `"보류"` → unknown, 분류 `"기부금"` → 원문 문자열 유지
- [x] 날짜: `"2026-11-15"` 그대로, datetime `"2026-11-15T23:30:00.000+09:00"` → 결정한 규칙대로
- [x] 보안: 경고 로그 문자열에 속성 값(계좌 등)이 포함되지 않음
- [x] 쓰기 페이로드: 승인 → `{ 상태: { status: { name: "승인" } }, 처리일: { date: { start: "2026-11-16" } } }`, 반려 → 반려 사유 rich_text 포함

**Playwright MCP** — 실제 데이터 표시는 T053에서 확인
- (UI 없음: 변환 계층)

## 변경 요약

**바뀐 파일**
- 생성 `src/lib/notion/payment-schema.ts`: `PAYMENT_PROPERTY_NAMES`(12개), `NOTION_RICH_TEXT_MAX_LENGTH` — 순수 상수(서버·클라이언트 의존성 없음)
- 생성 `src/lib/notion/payment-mapper.ts` (`import "server-only"`): `readTitle`·`readRichText`·`readNumber`·`readDate`·`readStatusName`·`readSelectName`·`readUrl`, `toStatusCode`, `toPaymentRecord`, `toStatusUpdateProperties`(반환 타입 SDK `UpdatePageParameters["properties"]`)
- 생성 `src/lib/notion/payment-mapper.test.ts` (T044): 28개

**결정 사항**
- 속성 접근은 `isPropertyOfType` 타입 가드(판별 유니온)로 좁힘 — `any`·`as` 단언 없음. 픽스처도 SDK 타입 그대로 작성
- 금액: 소수 → 반올림 + 경고, 유한수 아님 → null + 경고
- 날짜: 날짜만 → 그대로 / 오프셋 있는 시각 → KST 날짜(`toKstDateString`) / 오프셋 없는 시각 → 앞 10자리 / 존재하지 않는 날짜 → null + 경고
- 경고 문구: `[notion] <사유>: <속성 이름> (page <id>)` — 속성 없음·속성 타입 불일치·숫자가 아님·정수가 아니어서 반올림·날짜 형식 오류·알 수 없는 상태 옵션. 값은 넣지 않음(테스트로 계좌·금액·상태 이름 미포함 확인)
- 빈 값(null number/date/select/url, 빈 rich_text)은 경고 없이 null·""
- 증빙 빈 문자열 → null, 분류 옵션 밖 값은 원문 유지(경고 없음)
- 쓰기 페이로드: 상태 `{ status: { name } }`, 처리일 `{ date: { start } }`, 반려 사유는 생략 시 미포함·있으면 trim 후 항목 1개·빈 값이면 `[]`

**검증**
- `npx vitest run src/lib/notion/payment-mapper.test.ts` 28개 통과, 전체 497개, lint·`tsc --noEmit` 통과
- 두 파일에 `any`·`as unknown as` 0건, `"use client"` 파일의 `lib/notion` import 0건
- 실제 Notion 샘플(`.env.local`, 임시 테스트로 1회 실행 후 삭제): 30건 전부 변환, 경고 0건, 상태 요청10·승인8·지급완료7·반려5, 분류 4종, 예정일 빈 값 2건, `lastEditedTime` 보존

**남은 이슈**
- Notion 샘플에는 "알 수 없음" 상태 건이 없음(목업에는 1건). status 타입은 옵션 이름이 Notion에 있어야 저장되므로, unknown 화면 확인(T053)이 필요하면 Notion에 임시 옵션을 추가해 1건 만들어야 함

