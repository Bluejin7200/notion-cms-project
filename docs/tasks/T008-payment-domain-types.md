# T008: 지급 요청 도메인 타입·상수와 목록 조회 조건 스키마를 정의

> Phase 1 | 관련 기능: F001, F002, F005, F006, F007, F008 | 선행 작업: T001 | 크기: M | 상태: 완료

## 명세
- PRD "데이터 모델" 12개 속성 + `last_edited_time`을 도메인 타입으로 옮긴다. 서버·클라이언트 공용이므로 `@notionhq/client`·`server-only`·`node:*` import 금지.
- PRD F001: 목록 응답 `{ items, total, page, pageSize }`, 조건은 검색어·상태·연체만·페이지. F008: **목록 응답에는 계좌 필드 없음**, 상세에만 마스킹 값.
- PRD "상태 전이 규칙": 옵션 이름 불일치 → "알 수 없음".
- 파일 위치: `src/lib/payments.ts`가 아니라 `src/lib/payments/types.ts` (같은 이름의 파일·폴더 공존 회피, 진행 메모 참고). 조회 조건 Zod 스키마는 `src/lib/validations/payments-query.ts`.

## 관련 파일
- 생성: `src/lib/payments/types.ts`, `src/lib/validations/payments-query.ts`
- 참고: `src/lib/orders.ts` (상수·라벨 맵·조회 조건 스키마·응답 타입 구조), `src/lib/validations/common.ts`

## 착수 전 확인
- [x] `context7`로 Zod 4의 `z.coerce`·`z.stringbool`(또는 `z.enum(["true"])` 변환) 사용법 확인

## 구현 단계
- [x] 1. `PAYMENT_STATUSES = ["requested", "approved", "paid", "rejected"] as const`, `PaymentStatus`, `PaymentStatusOrUnknown = PaymentStatus | "unknown"`
- [x] 2. `NOTION_STATUS_NAMES: Record<PaymentStatus, string>` = 요청·승인·지급완료·반려, `PAYMENT_STATUS_LABELS`(unknown → "알 수 없음"), ~~배지 variant 맵~~ → T031로 이관 (변경 요약 참고)
- [x] 3. `PAYMENT_CATEGORIES = ["정산금", "용역비", "경비", "기타"]`, 타입은 `string | null`(옵션 밖 값은 원문 그대로 표시 — 로드맵 가정)
- [x] 4. `PaymentRecord`: `id, title, requester, payee, account, amount(number|null), dueDate(YYYY-MM-DD|null), status, category, evidenceUrl, rejectReason, processedDate, memo, lastEditedTime`
- [x] 5. `PaymentListItem`(계좌·증빙·메모·반려 사유 제외 + `isOverdue`), `EvidenceLink`(`valid`/`invalid`/`none` 구분 유니온), `PaymentDetail`(마스킹 `account` + `accountMaskWarning: boolean`, `evidence: EvidenceLink`, `isOverdue`, `lastEditedTime`)
- [x] 6. `PaymentsResponse = { items: PaymentListItem[]; total; page; pageSize }`, `PaymentsSummary = { counts: Record<PaymentStatus, number>; unknownCount; thisWeekAmount; thisMonthAmount; overdue: { count; amount } }`
- [x] 7. `paymentsQuerySchema`: `q`(trim, 최대 100자, 기본 ""), `status`(`PAYMENT_STATUSES` 선택), `overdue`(`"true"` → `true`, 없음 → `false`, 그 외 문자열 오류), `page`(정수 ≥1, 기본 1), `pageSize`(1~50, 기본 10), `PaymentsQuery = z.output<...>`

## 완료 기준
- [x] `paymentsQuerySchema.parse({ overdue: "true" })`가 `{ q: "", overdue: true, page: 1, pageSize: 10 }`(status 없음) 반환
- [x] `PaymentListItem` 타입에 `account` 키가 없음 (타입 수준)
- [x] `npx tsc --noEmit` 통과, 두 파일에 `any`·`@notionhq/client`·`server-only` 없음

## 테스트 체크리스트
**Vitest (T009)** — `npx vitest run src/lib/validations/payments-query.test.ts`
- [x] 정상: 빈 입력 → 기본값 (`q: ""`, `overdue: false`, `page: 1`, `pageSize: 10`)
- [x] 정상: `{ q: "  Acme  ", status: "approved", overdue: "true", page: "2" }` → trim·변환
- [x] 실패: `status: "unknown"`·`"요청"` → 오류
- [x] 실패: `overdue: "yes"` → 오류 (또는 정의한 규칙대로)
- [x] 경계값(`it.each`): `page` 0·-1·1.5 실패, `pageSize` 0·51 실패 / 1·50 통과, `q` 100자 통과·101자 실패
- [x] 라벨 맵: `PAYMENT_STATUSES` 전부와 `"unknown"`에 라벨이 존재

**Playwright MCP** — 해당 없음
- (UI 없음: 타입·스키마)

## 변경 요약
- **생성**: `src/lib/payments/types.ts` (상태·분류 상수, Notion 옵션명·라벨 맵, `PaymentRecord`·`PaymentListItem`·`EvidenceLink`·`PaymentDetail`·`PaymentsResponse`·`PaymentsSummary`), `src/lib/validations/payments-query.ts` (`paymentsQuerySchema`, `PaymentsQuery`·`PaymentsQueryInput`)
- **결정**
  - `overdue`는 `z.literal("true").optional().transform(...)`로 구현. `z.stringbool`은 기본값으로 "yes"·"1"·"false" 등도 받아들여(context7, Zod 4.6.7 문서) "true 외 오류" 규칙과 맞지 않음
  - 상태 배지 variant 맵은 types.ts에 두지 않고 **T031 `PaymentStatusBadge`로 이관**: T031 색 약속표(2026-12-08)가 "매핑은 `PaymentStatusBadge`의 Record 한 곳에서만"으로 정했고, `success`·`warning` variant는 T031에서 생겨 지금 두면 존재하지 않는 variant를 가리킴
  - `PaymentListItem`은 `Omit<PaymentRecord, "account" | "evidenceUrl" | "memo" | "rejectReason">` + `isOverdue`. `PaymentDetail`은 `evidenceUrl` 대신 `evidence: EvidenceLink`, 계좌는 마스킹 값 + `accountMaskWarning`
  - 날짜는 `IsoDate`(= `string`, KST `YYYY-MM-DD`) 별칭으로 표시만 함 (형식 검증은 T012·T043)
- **검증**: 임시 테스트로 `parse({ overdue: "true" })` = `{ q: "", overdue: true, page: 1, pageSize: 10 }`, `overdue: "false"` 실패, `PaymentListItem["account"]` 타입 오류 확인 후 삭제. `tsc --noEmit`·ESLint 통과, 두 파일에 `any`·`@notionhq/client`·`server-only` 없음
- **T009 (2026-12-14)**: `src/lib/validations/payments-query.test.ts` 33개 통과 — 기본값, `overdue: "true"` 변환, trim·문자열 변환, 상태 4개 통과 / `unknown`·`요청`·대문자·빈 값 거부, `overdue` "yes"·"1"·"false"·"TRUE"·빈 값 거부, page 0·-1·1.5·문자 거부(한국어 메시지), pageSize 0·51 실패 / 1·50 통과, q 100자 통과·101자 실패·trim 후 길이, 라벨 맵(unknown 포함)·Notion 옵션명 4개 일치
- **남은 이슈**: `?page=`(빈 문자열)는 `Number("")` = 0이라 실패 → nuqs가 기본값을 URL에서 지우므로 화면에선 생기지 않음. Route Handler에서는 400으로 응답됨(T025에서 그대로 둘지 확인)
