# T012: 서버 실행 시간대와 무관한 KST 날짜 유틸(오늘·이번 주·이번 달)을 작성

> Phase 1 | 관련 기능: F004, F005, F007 | 선행 작업: T001 | 크기: S | 상태: 완료

## 명세
- PRD "날짜 규칙": 오늘·이번 주·이번 달·연체 판단은 모두 서버에서 KST 기준 `YYYY-MM-DD`로 처리 (운영 서버가 UTC여도 어긋나지 않게).
- PRD F005: 이번 주 = 월~일. PRD "상태 전이 규칙": 처리일 = 마지막 상태 변경 시점의 KST 오늘(날짜만).
- 모든 함수는 `now: Date`(또는 `today` 문자열)를 인수로 받는다 (테스트 주입).
- `vitest.config.mts`가 `TZ=Asia/Seoul`로 고정되어 있어 UTC 버그를 놓칠 수 있다 → 구현이 프로세스 `TZ`에 의존하지 않아야 한다.

## 관련 파일
- 생성: `src/lib/date-kst.ts`
- 참고: `src/lib/format.ts` (기존 날짜 포맷), `vitest.config.mts`

## 착수 전 확인
- [x] `context7`로 `@date-fns/tz` `TZDate` 사용법 확인 → `Intl`만으로 충분하면 도입하지 않음 (결정을 진행 메모에 기록) → **도입 안 함** (변경 요약 참고)

## 구현 단계
- [x] 1. `toKstDateString(now: Date): string` — `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year, month, day })`로 `YYYY-MM-DD`
- [x] 2. 날짜 문자열 산술 헬퍼: `addDays(date: string, n)` — `Date.UTC` 기반으로 계산해 프로세스 TZ 비의존
- [x] 3. `getKstWeekRange(today: string): { start, end }` — 월요일 시작, 일요일 끝 (`getUTCDay()`로 요일 계산)
- [x] 4. `getKstMonthRange(today: string): { start, end }` — 1일 ~ 말일 (윤년 포함)
- [x] 5. `isDateInRange(date, range)` — 문자열 사전순 비교 (`YYYY-MM-DD`)
- [x] 6. 형식이 잘못된 `today` 입력 시 동작 정의 (오류 throw) → `RangeError`, 존재하지 않는 날짜(`2026-02-30`)도 거부

## 완료 기준
- [x] `toKstDateString(new Date("2026-11-15T15:00:00Z"))` = `"2026-11-16"`, `toKstDateString(new Date("2026-11-15T14:59:59Z"))` = `"2026-11-15"`
- [x] `getKstWeekRange("2026-11-15")`(일요일) = `{ start: "2026-11-09", end: "2026-11-15" }`
- [x] 파일에 `getHours`·`getDate`·`getDay`(로컬 시간대 메서드) 사용 없음

## 테스트 체크리스트
**Vitest (T013)** — `npx vitest run src/lib/date-kst.test.ts`
- [x] KST 자정 경계: `2026-11-15T14:59:59Z` → 15일, `2026-11-15T15:00:00Z` → 16일
- [x] 주 경계: 일요일 `2026-11-15` → 11/09~11/15, 월요일 `2026-11-16` → 11/16~11/22
- [x] 주가 월·연도를 넘는 경우: `2026-12-31`(목) → 12/28~2027-01-03
- [x] 월 범위: 2026-02 → 02-01~02-28, 2028-02(윤년) → 02-29, 12월 → 12-31
- [x] `it.each`로 요일 7일 모두의 주 시작이 월요일인지
- [x] 잘못된 형식(`"2026-13-01"`, `""`) → 오류
- [x] UTC 실행 확인: `TZ=UTC npx vitest run src/lib/date-kst.test.ts`로도 통과하는지 실행해 보고, config의 `env.TZ`가 외부 TZ를 덮어써 의미가 없으면 테스트 안에서 `process.env.TZ` 변경 없이 UTC instant 입력만으로 검증했음을 진행 메모에 기록 `[확인 필요]` → T012에서 확인: **덮어씀** (변경 요약 참고)

**Playwright MCP** — 해당 없음
- (UI 없음: 순수 함수)

## 변경 요약
- **생성**: `src/lib/date-kst.ts` — `toKstDateString(now)`, `isKstDateString`, `addDays`, `getKstWeekRange`, `getKstMonthRange`, `isDateInRange`, 타입 `KstDate`·`DateRange`
- **결정**
  - `@date-fns/tz` **도입 안 함**: KST는 서머타임 없는 고정 +9시간이라 `Intl.DateTimeFormat({ timeZone: "Asia/Seoul" })` + `Date.UTC`/`getUTC*` 산술로 충분. 의존성·번들 증가 없음
  - `toKstDateString`은 `formatToParts`로 연·월·일을 꺼내 조립 (`en-CA` 출력 형식 변화에 영향받지 않게). `Invalid Date`는 `RangeError`
  - 잘못된 날짜 문자열(형식 오류, `2026-13-01`, `2026-02-30`, `""`, `2026-1-01`)은 `RangeError`. 검사만 필요한 곳(T043 Notion 변환 등)을 위해 `isKstDateString` 공개
- **`[확인 필요]` 결과 — UTC 실행**: `vitest.config.mts`의 `env.TZ = "Asia/Seoul"`이 셸의 `TZ`를 **덮어씀** (`TZ=UTC npx vitest run` 안에서 `process.env.TZ`가 `Asia/Seoul`, 오프셋 -540 확인) → `TZ=UTC npx vitest`는 UTC 검증이 되지 않음. 대신 Vitest 없이 `TZ=UTC|America/Los_Angeles|Pacific/Kiritimati node --experimental-strip-types`로 직접 실행해 세 시간대 모두 같은 결과 확인 (KST 자정 경계·연말 주·윤년 월). T013에서는 UTC instant 입력으로 검증하고, UTC 실행 방법을 테스트 계획에 반영
- **검증**: 완료 기준 3개 확인(자정 경계 16일/15일, 일요일 주 11/09~11/15, 로컬 시간대 메서드 0건), `tsc --noEmit`·ESLint 통과
- **남은 이슈**: 없음. 정식 테스트는 T013
- **T013 테스트 (2026-12-14)**: `src/lib/date-kst.test.ts` 43개 통과
  - 체크리스트 7개 + 추가 케이스: KST 연말 자정 경계(→ 2027-01-01), 다른 오프셋 표기(`-08:00`) 입력, `Invalid Date`, `isKstDateString` 거부 7종, `addDays` 월·연·윤년 경계, 윤년 2월 말을 낀 주, 2000(윤년)·2100(평년) 2월, `isDateInRange` 양 끝 포함, UTC 서버 시나리오(UTC 일요일 15시 → KST 새 주, UTC 말일 15시 → KST 새 달)
  - UTC 실행: `TZ=UTC npx vitest run src/lib/date-kst.test.ts`도 43개 통과하지만 config `env.TZ`가 덮어써 의미 없음 → 프로세스 TZ를 바꾸지 않고 UTC instant(`…Z`) 입력으로 검증 (T012의 Node 직접 실행 3개 시간대 확인과 함께 시간대 비의존성 근거)
  - 전체 `npm test` 207개 통과, ESLint·`tsc --noEmit` 통과
