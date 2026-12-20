# T110: 지급완료 레코드를 공개용 지급 내역서로 변환하고 PDF 파일명을 만든다

> Phase 8 | 관련 기능: F014, F015 | 선행 작업: T107 | 크기: S | 상태: 완료

## 명세
- 공개 내역서·PDF에 담을 값만 고르는 순수 변환. `views.ts`와 같은 규칙으로 **스프레드 금지, 필드 명시 선택** (민감 필드 누출 방지).
- 지급완료(`paid`)가 아니면 `null` (조회 시점 재확인, ROADMAP 가정 6).
- 포함 (ROADMAP 가정 8): `title`, `requester`, `payee`, `account`(`toSafeAccount` 결과값만, 경고 플래그는 공개하지 않음), `amount`, `category`, `dueDate`, `paidDate`(= `processedDate`), `issuedAt`(KST `YYYY-MM-DD HH:mm`), `expiresAt`(링크 만료, KST 날짜), `statusLabel`("지급완료" 고정), `fileName`.
- 제외: `memo`, `rejectReason`, `evidenceUrl`, `notionUrl`(T138 이후), `lastEditedTime`, `id`.
- 파일명 (가정 11): `지급내역서_<제목>_<처리일 YYYYMMDD>.pdf`, 제목은 `sanitizeFileName(title, 50)`, 빈 제목이면 `지급내역서_<YYYYMMDD>.pdf`, 처리일이 없으면 `지급내역서_<제목>.pdf`. ASCII 대체 이름 `statement-<YYYYMMDD>.pdf`.

## 관련 파일
- 생성: `src/lib/statements/types.ts` — `PaymentStatement` 타입 (공용, 클라이언트 import 가능)
- 생성: `src/lib/statements/view.ts` — `toStatement(record: PaymentRecord, now: Date, expiresAtSec: number): PaymentStatement | null`, `buildStatementFileName(title, paidDate)`, `buildStatementAsciiFileName(paidDate)` (순수 함수, `server-only` 없음)
- 참고: `src/lib/payments/views.ts`(`toDetail` 명시 선택 패턴), `src/lib/payments/rules.ts`(`toSafeAccount`), `src/lib/http/content-disposition.ts`(T107 `sanitizeFileName`), `src/lib/date-kst.ts`(T107 `formatKstDateTime`·`toCompactDate`, `toKstDateString`)

## 착수 전 확인
- [x] T107 함수 시그니처 확인

## 구현 단계
- [x] 1. `PaymentStatement` 타입 정의 (주석에 노출 금지 필드 명시)
- [x] 2. `toStatement`: `status !== "paid"` → `null`, 필드 명시 선택, `issuedAt = formatKstDateTime(now)`, `expiresAt = toKstDateString(new Date(exp * 1000))`
- [x] 3. 파일명 함수 2개

## 완료 기준
- [x] `Object.keys(toStatement(paidRecord, now, exp))`가 허용 목록 12개와 정확히 일치
- [x] `requested`·`approved`·`rejected`·`unknown` 레코드 → `null`
- [x] 비마스킹 계좌 → `"(가려짐)"`, 결과에 원문 없음

## 테스트 체크리스트
**Vitest (T111)** — `npx vitest run src/lib/statements/view.test.ts`
- [x] 상태 5종 `it.each`: `paid`만 객체, 나머지 `null`
- [x] 키 허용 목록 일치 (`memo`·`rejectReason`·`evidenceUrl`·`lastEditedTime`·`id` 없음), 레코드에 값이 들어 있어도 결과 JSON 문자열에 메모·반려 사유 원문이 없음
- [x] 계좌: 마스킹 형식 → 그대로, 비형식 → `(가려짐)`, 빈 값 → 빈 문자열
- [x] null 값: 금액·예정일·처리일·분류 null 유지
- [x] `issuedAt`: UTC 15:00 → 다음 날 KST 00:00
- [x] 파일명: 정상 / 금지 문자 포함 제목 / 50자 초과 / 빈 제목 / 처리일 null / ASCII 대체 이름

**Playwright MCP** — 화면 확인은 T118·T123
- (UI 없음: 순수 함수)

## 변경 요약
- 생성 `src/lib/statements/types.ts`: `PaymentStatement` 12개 필드 (주석에 노출 금지 필드 명시)
- 생성 `src/lib/statements/view.ts` (순수 함수, `server-only` 없음): `toStatement(record, now, expiresAtSec)`, `buildStatementFileName(title, paidDate)`, `buildStatementAsciiFileName(paidDate)`, `STATEMENT_TITLE_MAX_LENGTH`(50)
- 결정: `statusLabel`은 `PAYMENT_STATUS_LABELS.paid` 재사용. 제목·처리일이 모두 비면 `지급내역서.pdf`, 처리일이 없으면 ASCII 대체 이름은 `statement.pdf`. 파일명 공백은 `sanitizeFileName` 규칙대로 `_`
- 테스트(T111): `view.test.ts` 24개 (상태 5종, 키 허용 목록, 노출 금지 값 부재, 계좌 3종·비마스킹 원문 부재, null 유지, KST 경계, 파일명 6종, ASCII 2종), 전체 798개 통과
