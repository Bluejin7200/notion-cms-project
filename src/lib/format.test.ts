import { afterEach, describe, expect, it, vi } from "vitest"

import {
  formatCompactNumber,
  formatCurrency,
  formatDate,
  formatIsoDate,
  formatNumber,
  formatRelative,
  formatRelativeTime,
} from "@/lib/format"

describe("formatDate", () => {
  it("기본 패턴으로 한국식 날짜를 만든다", () => {
    expect(formatDate("2026-10-04T09:00:00+09:00")).toBe("2026. 10. 04.")
  })

  it("패턴을 지정할 수 있다", () => {
    expect(formatDate(new Date(2026, 0, 5), "yyyy-MM-dd")).toBe("2026-01-05")
  })
})

describe("formatIsoDate", () => {
  it("YYYY-MM-DD를 formatDate 기본 패턴과 같은 모양으로 바꾼다", () => {
    expect(formatIsoDate("2026-11-20")).toBe("2026. 11. 20.")
    expect(formatIsoDate("2026-11-20")).toBe(formatDate("2026-11-20T00:00:00+09:00"))
  })

  it("Date로 바꾸지 않아 프로세스 시간대와 관계없이 같은 날짜", () => {
    // UTC보다 늦은 시간대에서 new Date("2026-01-01")은 전날(12월 31일)로 표시됨
    expect(formatIsoDate("2026-01-01")).toBe("2026. 01. 01.")
  })

  it.each(["", "2026-1-5", "2026-11-20T00:00:00Z", "20261120"])("형식이 다르면 원문 그대로: %j", (value) => {
    expect(formatIsoDate(value)).toBe(value)
  })
})

describe("formatRelative", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("현재 기준 상대 시간을 한국어로 표시한다", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-10-04T12:00:00+09:00"))
    expect(formatRelative("2026-10-04T11:57:00+09:00")).toBe("3분 전")
  })
})

describe("숫자 포맷", () => {
  it("천 단위 구분 기호를 넣는다", () => {
    expect(formatNumber(1234567)).toBe("1,234,567")
  })

  it("원화 통화 기호를 붙인다", () => {
    expect(formatCurrency(12000)).toBe("₩12,000")
  })

  it("큰 수를 한국식 단위로 축약한다", () => {
    expect(formatCompactNumber(12000)).toBe("1.2만")
  })
})

describe("formatRelativeTime (F016 마지막 갱신)", () => {
  const FETCHED_AT = "2026-12-21T00:00:00.000Z"
  const base = Date.parse(FETCHED_AT)
  const after = (seconds: number) => base + seconds * 1000

  it.each<[string, number, string]>([
    ["0초", 0, "방금 전"],
    ["9초", 9, "방금 전"],
    ["10초", 10, "10초 전"],
    ["59초", 59, "59초 전"],
    ["60초", 60, "1분 전"],
    ["119초", 119, "1분 전"],
    ["59분 59초", 59 * 60 + 59, "59분 전"],
    ["60분", 60 * 60, "1시간 전"],
    ["25시간", 25 * 60 * 60, "25시간 전"],
  ])("%s 뒤 → %s", (_, seconds, expected) => {
    expect(formatRelativeTime(FETCHED_AT, after(seconds))).toBe(expected)
  })

  it("미래 시각(클라이언트 시계가 느림)은 \"방금 전\"", () => {
    expect(formatRelativeTime(FETCHED_AT, after(-120))).toBe("방금 전")
  })

  it.each([[""], ["not-a-date"], ["2026-13-45T99:00:00Z"]])("잘못된 시각 %j → 빈 문자열", (value) => {
    expect(formatRelativeTime(value, base)).toBe("")
  })

  it("시간대 표기가 다른 같은 시각도 같은 결과 (+09:00)", () => {
    expect(formatRelativeTime("2026-12-21T09:00:00.000+09:00", after(30))).toBe("30초 전")
  })
})
