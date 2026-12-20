// KST(Asia/Seoul) 기준 날짜 유틸 (서버·클라이언트 공용)
// 운영 서버가 UTC여도 결과가 같도록 프로세스 시간대(TZ)에 의존하지 않는다
// - Date → KST 날짜: Intl의 timeZone 옵션 사용
// - 날짜 문자열 산술: Date.UTC + getUTC* 메서드만 사용 (getDate·getDay 등 로컬 메서드 금지)

/** KST 기준 날짜 문자열 (YYYY-MM-DD) */
export type KstDate = string

export type DateRange = {
  /** 시작일 (포함) */
  start: KstDate
  /** 종료일 (포함) */
  end: KstDate
}

const KST_DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const DAY_MS = 24 * 60 * 60 * 1000

/** 주어진 시각의 KST 날짜 (처리일·오늘 계산에 사용) */
export function toKstDateString(now: Date): KstDate {
  if (Number.isNaN(now.getTime())) {
    throw new RangeError("올바르지 않은 시각입니다.")
  }

  // 로케일 출력 형식 변화에 영향받지 않도록 부분별로 꺼내 조립
  const parts = KST_DATE_FORMAT.formatToParts(now)
  const pick = (type: "year" | "month" | "day") => parts.find((part) => part.type === type)?.value ?? ""

  return `${pick("year")}-${pick("month")}-${pick("day")}`
}

/** YYYY-MM-DD 문자열이 실제로 존재하는 날짜인지 */
export function isKstDateString(value: string): boolean {
  return parseDate(value) !== null
}

/** YYYY-MM-DD → 해당 날짜 UTC 자정의 epoch ms (형식·날짜가 잘못되면 null) */
function parseDate(value: string): number | null {
  const match = DATE_PATTERN.exec(value)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const time = Date.UTC(year, month - 1, day)
  const date = new Date(time)

  // 2026-02-30처럼 넘친 날짜는 다른 날로 바뀌므로 되돌려 비교해 거부
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null
  }
  return time
}

/** 형식이 잘못되면 오류를 던지는 파싱 */
function parseDateOrThrow(value: string): number {
  const time = parseDate(value)
  if (time === null) {
    throw new RangeError(`올바르지 않은 날짜 형식입니다: "${value}" (YYYY-MM-DD)`)
  }
  return time
}

/** epoch ms(UTC 자정) → YYYY-MM-DD */
function formatUtcDate(time: number): KstDate {
  return new Date(time).toISOString().slice(0, 10)
}

/** 날짜 문자열에 n일을 더함 (음수 가능) */
export function addDays(date: KstDate, days: number): KstDate {
  return formatUtcDate(parseDateOrThrow(date) + days * DAY_MS)
}

/** 이번 주 범위 (월요일 ~ 일요일) */
export function getKstWeekRange(today: KstDate): DateRange {
  const time = parseDateOrThrow(today)
  // getUTCDay: 일 0 ~ 토 6 → 월요일 기준 경과 일수 (월 0 ~ 일 6)
  const daysSinceMonday = (new Date(time).getUTCDay() + 6) % 7
  const start = formatUtcDate(time - daysSinceMonday * DAY_MS)

  return { start, end: addDays(start, 6) }
}

/** 이번 달 범위 (1일 ~ 말일) */
export function getKstMonthRange(today: KstDate): DateRange {
  const date = new Date(parseDateOrThrow(today))
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()

  return {
    start: formatUtcDate(Date.UTC(year, month, 1)),
    // 다음 달 0일 = 이번 달 말일 (윤년 자동 반영)
    end: formatUtcDate(Date.UTC(year, month + 1, 0)),
  }
}

/** 날짜가 범위 안(양 끝 포함)인지. YYYY-MM-DD는 사전순 비교가 날짜순과 같다 */
export function isDateInRange(date: KstDate, range: DateRange): boolean {
  return date >= range.start && date <= range.end
}

const KST_DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  // 자정을 "24"가 아닌 "00"으로 표시하는 24시간제
  hourCycle: "h23",
})

/** 주어진 시각의 KST 일시 (YYYY-MM-DD HH:mm, 내역서 발급 일시 등 표시용) */
export function formatKstDateTime(now: Date): string {
  if (Number.isNaN(now.getTime())) {
    throw new RangeError("올바르지 않은 시각입니다.")
  }

  const parts = KST_DATE_TIME_FORMAT.formatToParts(now)
  const pick = (type: "year" | "month" | "day" | "hour" | "minute") =>
    parts.find((part) => part.type === type)?.value ?? ""

  return `${pick("year")}-${pick("month")}-${pick("day")} ${pick("hour")}:${pick("minute")}`
}

/** YYYY-MM-DD → YYYYMMDD (파일명용, 형식이 잘못되면 RangeError) */
export function toCompactDate(date: KstDate): string {
  parseDateOrThrow(date)
  return date.replaceAll("-", "")
}
