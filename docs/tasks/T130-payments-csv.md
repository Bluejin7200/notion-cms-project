# T130: 지급 요청 목록을 엑셀 호환 CSV로 바꾸는 변환기(이스케이프·수식 주입 방지·BOM)를 만든다

> Phase 9 | 관련 기능: F018 | 선행 작업: T125 | 크기: S | 상태: 대기

## 명세
- 입력: `filterPayments` 결과(`PaymentListRecord[]`, 이미 정렬됨)와 `today`. 출력: 문자열.
- 열 (ROADMAP 가정 15): 제목, 요청자, 수령처, 금액, 지급 예정일, 분류, 상태, 처리일, 연체 여부(`예`/빈 칸). **계좌·증빙·메모·반려 사유·Notion URL 없음** — 입력 타입 `PaymentListRecord`에 해당 필드가 없어 구조적으로 제외.
- 형식: 맨 앞 UTF-8 BOM(`\uFEFF`), 줄바꿈 CRLF, 마지막 줄 뒤 CRLF, RFC 4180 — 셀에 `"`·`,`·CR·LF가 있으면 `"`로 감싸고 내부 `"`는 `""`.
- **수식 주입 방지**: 문자열 셀이 `=`·`+`·`-`·`@`·탭(`\t`)·CR(`\r`)로 시작하면 앞에 `'`를 붙인 뒤 이스케이프. 숫자 셀(금액)은 `String(number)` 그대로(음수 `-100`도 숫자로 유지), `null`은 빈 칸.
- 상태는 표시 라벨(`PAYMENT_STATUS_LABELS`, 알 수 없음 포함), 날짜는 `YYYY-MM-DD` 그대로.

## 관련 파일
- 생성: `src/lib/payments/csv.ts` — `CSV_COLUMNS`(라벨·추출 함수 표), `escapeCsvCell(value: string | number | null): string`, `toPaymentsCsv(records, today): string` (공용 순수 모듈)
- 참고: `src/lib/payments/rules.ts`(`isOverdue`), `src/lib/payments/types.ts`(`PAYMENT_STATUS_LABELS`), `src/lib/payments/views.ts`(필드 명시 선택 원칙)

## 착수 전 확인
- [ ] OWASP CSV Injection 권고의 시작 문자 목록 확인(`=`, `+`, `-`, `@`, 탭, CR, LF, 전각 `＝` `＋` `－` `＠` — 2026-12-18 prd-validator 확인, 가정 15). 응답은 `ReadableStream` 스트리밍(Vercel 4.5MB 상한) — T132에 반영

## 구현 단계
- [ ] 1. `escapeCsvCell` (타입별 분기)
- [ ] 2. 열 정의 표와 `toPaymentsCsv` (헤더 행 + 데이터 행 `join("\r\n")` + 끝 CRLF, 앞에 BOM)
- [ ] 3. 파일 주석에 열 추가 시 민감 필드 금지 규칙 명시

## 완료 기준
- [ ] `toPaymentsCsv([], today)` = `"\uFEFF제목,요청자,수령처,금액,지급 예정일,분류,상태,처리일,연체 여부\r\n"`
- [ ] 제목 `=SUM(A1)` → 셀 `'=SUM(A1)`, 제목 `a,"b"` → `"a,""b"""`
- [ ] 모듈이 `node:*`·`server-only`·`next/*`를 import하지 않음

## 테스트 체크리스트
**Vitest (T131)** — `npx vitest run src/lib/payments/csv.test.ts`
- [ ] 헤더 9열 순서, BOM, CRLF, 끝 CRLF
- [ ] 이스케이프(`it.each`): 쉼표·따옴표·LF·CRLF·앞뒤 공백 유지
- [ ] 수식 주입(`it.each`): `=`·`+`·`-`·`@`·`\t`·`\r` 시작 문자열 → `'` 접두, 중간에 있는 `=`는 변화 없음, `'` 접두 후 따옴표 감싸기 조합(`=a,b`)
- [ ] 숫자: 금액 0·음수·큰 수는 숫자 그대로(`'` 없음), null → 빈 칸
- [ ] 상태 라벨 5종(알 수 없음 포함), 연체 여부 `isOverdue` 결과와 일치(`today` 주입)
- [ ] 계좌 등 민감 필드: 입력 객체에 `account` 키를 억지로 넣어도(`as` 캐스팅) 출력에 없음
- [ ] 한글 NFD 입력 그대로 보존(변환하지 않음)

**Playwright MCP** — 다운로드 확인은 T136
- (UI 없음: 순수 함수)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
