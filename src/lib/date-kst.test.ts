import { describe, expect, it } from "vitest"

import {
  addDays,
  formatKstDateTime,
  getKstMonthRange,
  getKstWeekRange,
  isDateInRange,
  isKstDateString,
  toCompactDate,
  toKstDateString,
} from "@/lib/date-kst"

// vitest.config.mts의 env.TZ(Asia/Seoul)가 셸 TZ를 덮어쓰므로
// 시간대 비의존성은 프로세스 TZ를 바꾸지 않고 UTC instant(…Z) 입력으로 검증한다

describe("toKstDateString", () => {
  it("KST 자정(UTC 15시) 직전은 같은 날, 자정부터는 다음 날이다", () => {
    expect(toKstDateString(new Date("2026-11-15T14:59:59Z"))).toBe("2026-11-15")
    expect(toKstDateString(new Date("2026-11-15T15:00:00Z"))).toBe("2026-11-16")
  })

  it("UTC 날짜가 바뀌어도 KST 기준으로 계산한다", () => {
    // UTC 00:00 = KST 09:00 → 같은 날
    expect(toKstDateString(new Date("2026-11-16T00:00:00Z"))).toBe("2026-11-16")
    // UTC 23:59 = KST 다음 날 08:59
    expect(toKstDateString(new Date("2026-11-16T23:59:59Z"))).toBe("2026-11-17")
  })

  it("KST 연말 자정 경계에서 연도가 바뀐다", () => {
    expect(toKstDateString(new Date("2026-12-31T14:59:59.999Z"))).toBe("2026-12-31")
    expect(toKstDateString(new Date("2026-12-31T15:00:00Z"))).toBe("2027-01-01")
  })

  it("다른 오프셋으로 표기된 같은 시각은 같은 KST 날짜다", () => {
    // 미국 서부 11/15 22:00(-08:00) = UTC 11/16 06:00 = KST 11/16 15:00
    expect(toKstDateString(new Date("2026-11-15T22:00:00-08:00"))).toBe("2026-11-16")
  })

  it("Invalid Date면 RangeError를 던진다", () => {
    expect(() => toKstDateString(new Date("잘못된 값"))).toThrow(RangeError)
  })
})

describe("isKstDateString", () => {
  it("존재하는 YYYY-MM-DD만 true다", () => {
    expect(isKstDateString("2026-11-15")).toBe(true)
    expect(isKstDateString("2028-02-29")).toBe(true)
  })

  it.each(["", "2026-13-01", "2026-02-30", "2026-02-29", "2026-1-01", "2026/11/15", "2026-11-15T00:00:00Z"])(
    "%j는 false다",
    (value) => {
      expect(isKstDateString(value)).toBe(false)
    },
  )
})

describe("addDays", () => {
  it("월·연도를 넘어 더하고 뺀다", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01")
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01")
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31")
    expect(addDays("2026-11-15", 0)).toBe("2026-11-15")
  })

  it("윤년 2월 말일을 반영한다", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29")
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01")
  })

  it("잘못된 날짜면 RangeError를 던진다", () => {
    expect(() => addDays("2026-02-30", 1)).toThrow(RangeError)
  })
})

describe("getKstWeekRange", () => {
  it("일요일은 그 주 월요일부터 자기 자신까지다", () => {
    expect(getKstWeekRange("2026-11-15")).toEqual({ start: "2026-11-09", end: "2026-11-15" })
  })

  it("월요일은 자기 자신부터 일요일까지다", () => {
    expect(getKstWeekRange("2026-11-16")).toEqual({ start: "2026-11-16", end: "2026-11-22" })
  })

  it("주가 월·연도를 넘는 경우를 처리한다", () => {
    // 2026-12-31(목) → 12/28(월) ~ 2027-01-03(일)
    expect(getKstWeekRange("2026-12-31")).toEqual({ start: "2026-12-28", end: "2027-01-03" })
    expect(getKstWeekRange("2027-01-03")).toEqual({ start: "2026-12-28", end: "2027-01-03" })
  })

  it("윤년 2월 말을 낀 주를 처리한다", () => {
    // 2028-02-29(화) → 02/28(월) ~ 03/05(일)
    expect(getKstWeekRange("2028-02-29")).toEqual({ start: "2028-02-28", end: "2028-03-05" })
  })

  // 2026-11-16(월) ~ 2026-11-22(일)
  it.each([
    ["월", "2026-11-16"],
    ["화", "2026-11-17"],
    ["수", "2026-11-18"],
    ["목", "2026-11-19"],
    ["금", "2026-11-20"],
    ["토", "2026-11-21"],
    ["일", "2026-11-22"],
  ])("%s요일(%s)의 주는 월요일에 시작해 일요일에 끝난다", (_, today) => {
    expect(getKstWeekRange(today)).toEqual({ start: "2026-11-16", end: "2026-11-22" })
  })

  it.each(["2026-13-01", ""])("잘못된 형식 %j는 RangeError를 던진다", (value) => {
    expect(() => getKstWeekRange(value)).toThrow(RangeError)
  })
})

describe("getKstMonthRange", () => {
  it.each([
    ["2026-02-15", "2026-02-01", "2026-02-28"],
    ["2028-02-01", "2028-02-01", "2028-02-29"],
    ["2100-02-10", "2100-02-01", "2100-02-28"], // 100의 배수는 평년
    ["2000-02-10", "2000-02-01", "2000-02-29"], // 400의 배수는 윤년
    ["2026-04-30", "2026-04-01", "2026-04-30"],
    ["2026-12-01", "2026-12-01", "2026-12-31"],
    ["2026-01-31", "2026-01-01", "2026-01-31"],
  ])("%s → %s ~ %s", (today, start, end) => {
    expect(getKstMonthRange(today)).toEqual({ start, end })
  })

  it.each(["2026-13-01", "", "2026-02-30"])("잘못된 형식 %j는 RangeError를 던진다", (value) => {
    expect(() => getKstMonthRange(value)).toThrow(RangeError)
  })
})

describe("isDateInRange", () => {
  const range = { start: "2026-12-28", end: "2027-01-03" }

  it("양 끝을 포함한다", () => {
    expect(isDateInRange("2026-12-28", range)).toBe(true)
    expect(isDateInRange("2027-01-03", range)).toBe(true)
    expect(isDateInRange("2026-12-31", range)).toBe(true)
  })

  it("범위 밖은 false다", () => {
    expect(isDateInRange("2026-12-27", range)).toBe(false)
    expect(isDateInRange("2027-01-04", range)).toBe(false)
  })
})

describe("UTC 서버 시나리오 (now → 오늘 → 범위)", () => {
  it("UTC 일요일 15시(KST 월요일 0시)에는 새 주가 시작된다", () => {
    // UTC 기준으로는 아직 일요일이지만 KST로는 월요일
    const today = toKstDateString(new Date("2026-11-15T15:00:00Z"))
    expect(getKstWeekRange(today)).toEqual({ start: "2026-11-16", end: "2026-11-22" })
  })

  it("UTC 말일 15시(KST 다음 달 1일)에는 새 달이 시작된다", () => {
    const today = toKstDateString(new Date("2026-11-30T15:00:00Z"))
    expect(getKstMonthRange(today)).toEqual({ start: "2026-12-01", end: "2026-12-31" })
  })
})

describe("formatKstDateTime", () => {
  it("UTC 시각을 KST YYYY-MM-DD HH:mm으로 (+9시간)", () => {
    expect(formatKstDateTime(new Date("2026-12-18T15:30:00Z"))).toBe("2026-12-19 00:30")
  })

  it.each([
    ["KST 자정 직전 (UTC 14:59)", "2026-12-18T14:59:59Z", "2026-12-18 23:59"],
    ["KST 자정 (UTC 15:00) → 24시가 아닌 00시", "2026-12-18T15:00:00Z", "2026-12-19 00:00"],
    ["연말 경계", "2026-12-31T15:00:00Z", "2027-01-01 00:00"],
    ["오후 시각 24시간제", "2026-12-18T05:07:00Z", "2026-12-18 14:07"],
  ])("%s", (_label, iso, expected) => {
    expect(formatKstDateTime(new Date(iso))).toBe(expected)
  })

  it("잘못된 Date → RangeError", () => {
    expect(() => formatKstDateTime(new Date("invalid"))).toThrow(RangeError)
  })
})

describe("toCompactDate", () => {
  it("YYYY-MM-DD → YYYYMMDD", () => {
    expect(toCompactDate("2026-12-18")).toBe("20261218")
  })

  it.each(["2026-1-18", "20261218", "2026-02-30", ""])("잘못된 형식 %s → RangeError", (value) => {
    expect(() => toCompactDate(value)).toThrow(RangeError)
  })
})
