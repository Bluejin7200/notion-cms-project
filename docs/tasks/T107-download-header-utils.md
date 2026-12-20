# T107: 한글 파일명 다운로드 헤더와 KST 일시 형식 공용 유틸을 만든다

> Phase 7 | 관련 기능: F015, F018 | 선행 작업: T101 | 크기: S | 상태: 완료

## 명세
- PDF(F015)와 CSV(F018)는 모두 한글 파일명으로 내려받는다. 브라우저 호환을 위해 ASCII 대체 이름 `filename`과 UTF-8 `filename*`(RFC 5987/6266)을 함께 쓴다.
- 파일명 안전화: `/ \ : * ? " < > |`·제어문자(U+0000–001F, U+007F) 제거, 연속 공백 → `_`, 앞뒤 `_`·`.` 제거, 최대 길이 자르기(서로게이트 쌍을 자르지 않도록 `Array.from` 기준).
- 내역서 "발급 일시"는 KST `YYYY-MM-DD HH:mm`. 기존 `src/lib/date-kst.ts`는 날짜만 다루므로 같은 방식(`Intl` `timeZone: "Asia/Seoul"`, 프로세스 TZ 비의존)으로 일시 함수를 추가한다.
- CSV 파일명 날짜용 `YYYYMMDD`도 함께 제공.

## 관련 파일
- 생성: `src/lib/http/content-disposition.ts` — `sanitizeFileName(name, maxLength)`, `buildAttachmentDisposition(fileName, asciiFallback)` (순수 함수, 서버·클라이언트 공용)
- 수정: `src/lib/date-kst.ts` — `formatKstDateTime(now: Date): string`, `toCompactDate(date: KstDate): string`(`2026-12-18` → `20261218`)
- 참고: `src/lib/date-kst.ts`의 `KST_DATE_FORMAT`·`formatToParts` 패턴, `src/lib/format.ts`

## 착수 전 확인
- [x] RFC 5987 `attr-char` 범위 확인: `encodeURIComponent` 후 `'`·`(`·`)`·`*`도 퍼센트 인코딩해야 함
- [x] `next16-docs`: 해당 없음 (순수 함수)

## 구현 단계
- [x] 1. `sanitizeFileName` 작성 (빈 결과면 호출자가 대체 이름 사용하도록 빈 문자열 반환)
- [x] 2. `buildAttachmentDisposition`: `attachment; filename="<ASCII 대체>"; filename*=UTF-8''<인코딩>` — ASCII 대체 이름의 `"`·`\` 제거
- [x] 3. `formatKstDateTime`: `hourCycle: "h23"`로 24시간, `formatToParts`로 조립. 잘못된 `Date`는 `RangeError` (기존 `toKstDateString`과 같은 규칙)
- [x] 4. `toCompactDate`: 형식 검사 후 `-` 제거

## 완료 기준
- [x] `buildAttachmentDisposition("지급내역서_웹 유지보수_20261218.pdf", "statement-20261218.pdf")` 결과에 `filename="statement-20261218.pdf"`와 `filename*=UTF-8''%EC%A7%80%EA%B8%89...` 포함
- [x] `formatKstDateTime(new Date("2026-12-18T15:30:00Z"))` = `"2026-12-19 00:30"`
- [x] 두 모듈이 `node:*`·`server-only`·`next/*`를 import하지 않음

## 테스트 체크리스트
**Vitest (T108)** — `npx vitest run src/lib/http/content-disposition.test.ts src/lib/date-kst.test.ts`
- [x] 정상: 한글·영문·숫자 파일명
- [x] 금지 문자(`it.each`): `/ \ : * ? " < > |` 각각 제거
- [x] 제어문자·개행 제거 (헤더 주입 방지: 결과에 `\r`·`\n` 없음)
- [x] 경계값: 빈 문자열 → 빈 결과, 공백만, 최대 길이 정확히·초과, 이모지가 경계에 걸릴 때 깨진 서로게이트 없음
- [x] 인코딩: `'`·`(`·`)`·`*`·공백·`%`가 `filename*`에서 퍼센트 인코딩
- [x] ASCII 대체 이름의 따옴표 제거
- [x] `formatKstDateTime`: KST 자정 직전·직후(UTC 14:59/15:00), 연말 경계, 잘못된 Date → RangeError
- [x] `toCompactDate`: 정상, 잘못된 형식 → RangeError

**Playwright MCP** — 헤더 실측은 T123·T136
- (UI 없음: 순수 함수)

## 변경 요약
- 생성 `src/lib/http/content-disposition.ts`: `sanitizeFileName(name, maxLength)`, `encodeRfc5987Value(value)`, `buildAttachmentDisposition(fileName, asciiFallback)` — 순수 함수, `node:*`·`server-only`·`next/*` import 없음
- 수정 `src/lib/date-kst.ts`: `formatKstDateTime(now)`(`hourCycle: "h23"`, 자정은 `00`), `toCompactDate(date)`(기존 `parseDateOrThrow`로 형식 검사)
- 결정: `encodeRfc5987Value`를 따로 export (CSV·PDF 외 재사용과 테스트용). ASCII 대체 이름은 `"`·`\`뿐 아니라 출력 가능한 ASCII(U+0020–007E) 밖의 문자를 모두 제거해 `Headers`에 넣을 때 오류·주입이 없게 함. 자른 뒤 끝에 남은 `_`·`.`도 다시 제거
- 테스트(T108): `content-disposition.test.ts` 30개 신규, `date-kst.test.ts`에 `formatKstDateTime`·`toCompactDate` 11개 추가, 전체 768개 통과
- 헤더 실측은 T123(PDF)·T136(CSV)에서
