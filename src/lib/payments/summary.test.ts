import { describe, expect, it } from "vitest"

import { summarizePayments } from "@/lib/payments/summary"
import type { PaymentRecord, PaymentsSummary } from "@/lib/payments/types"

function makeRecord(overrides: Partial<PaymentRecord>): PaymentRecord {
  return {
    id: "page-0",
    title: "샘플 건",
    requester: "김요청",
    payee: "샘플상사",
    account: "국민 ***-1234",
    amount: 0,
    dueDate: null,
    status: "requested",
    category: "기타",
    evidenceUrl: null,
    rejectReason: "",
    processedDate: null,
    memo: "",
    lastEditedTime: "2026-12-14T00:00:00.000Z",
    notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
    ...overrides,
  }
}

const EMPTY_SUMMARY: PaymentsSummary = {
  counts: { requested: 0, approved: 0, paid: 0, rejected: 0 },
  unknownCount: 0,
  thisWeekAmount: 0,
  thisMonthAmount: 0,
  overdue: { count: 0, amount: 0 },
}

describe("summarizePayments 기본", () => {
  it("빈 배열이면 모든 값이 0이다", () => {
    expect(summarizePayments([], "2026-12-16")).toEqual(EMPTY_SUMMARY)
  })

  // 오늘 2026-12-16(수): 이번 주 12/14(월) ~ 12/20(일), 이번 달 12/01 ~ 12/31
  // 금액을 서로 다른 값으로 두어 합계만 보고 어떤 건이 들어갔는지 알 수 있게 함
  const TODAY = "2026-12-16"
  const RECORDS = [
    makeRecord({ id: "a", status: "requested", dueDate: "2026-12-15", amount: 100 }), // 주·월·연체
    makeRecord({ id: "b", status: "approved", dueDate: "2026-12-18", amount: 200 }), // 주·월
    makeRecord({ id: "c", status: "requested", dueDate: "2026-12-25", amount: 400 }), // 월
    makeRecord({ id: "d", status: "approved", dueDate: "2026-12-10", amount: 800 }), // 월·연체
    makeRecord({ id: "e", status: "paid", dueDate: "2026-12-15", amount: 1_600 }), // 건수만
    makeRecord({ id: "f", status: "rejected", dueDate: "2026-12-15", amount: 3_200 }), // 건수만
    makeRecord({ id: "g", status: "requested", dueDate: null, amount: 6_400 }), // 건수만 (빈 예정일)
    makeRecord({ id: "h", status: "unknown", dueDate: "2026-12-15", amount: 12_800 }), // unknownCount만
    makeRecord({ id: "i", status: "approved", dueDate: "2026-11-30", amount: 25_600 }), // 연체만
    makeRecord({ id: "j", status: "requested", dueDate: "2027-01-01", amount: 51_200 }), // 건수만 (다음 달)
  ]

  it("상태별 건수 4종과 unknownCount를 센다 (빈 예정일 건도 건수에 포함)", () => {
    const summary = summarizePayments(RECORDS, TODAY)
    expect(summary.counts).toEqual({ requested: 4, approved: 3, paid: 1, rejected: 1 })
    expect(summary.unknownCount).toBe(1)
  })

  it("주·월 합계는 요청·승인 건만, 연체 건도 함께 더한다", () => {
    const summary = summarizePayments(RECORDS, TODAY)
    expect(summary.thisWeekAmount).toBe(100 + 200)
    expect(summary.thisMonthAmount).toBe(100 + 200 + 400 + 800)
  })

  it("연체는 요청·승인 + 예정일 < 오늘인 건의 수와 금액이다", () => {
    expect(summarizePayments(RECORDS, TODAY).overdue).toEqual({ count: 3, amount: 100 + 800 + 25_600 })
  })

  it("이번 주 안 연체 요청 건은 주 합계·월 합계·연체 금액 모두에 들어간다 (중복 집계)", () => {
    const summary = summarizePayments([RECORDS[0]], TODAY)
    expect(summary.thisWeekAmount).toBe(100)
    expect(summary.thisMonthAmount).toBe(100)
    expect(summary.overdue).toEqual({ count: 1, amount: 100 })
  })

  it.each(["paid", "rejected", "unknown"] as const)("%s 건은 합계·연체에서 제외한다", (status) => {
    const summary = summarizePayments([makeRecord({ status, dueDate: "2026-12-15", amount: 999 })], TODAY)
    expect(summary.thisWeekAmount).toBe(0)
    expect(summary.thisMonthAmount).toBe(0)
    expect(summary.overdue).toEqual({ count: 0, amount: 0 })
  })

  it("예정일이 빈 요청 건은 합계·연체에서 제외하고 건수에는 넣는다", () => {
    const summary = summarizePayments([makeRecord({ status: "requested", dueDate: null, amount: 999 })], TODAY)
    expect(summary).toEqual({ ...EMPTY_SUMMARY, counts: { ...EMPTY_SUMMARY.counts, requested: 1 } })
  })

  it("금액이 null이면 합계에 0으로 더하고 연체 건수에는 들어간다", () => {
    const summary = summarizePayments(
      [
        makeRecord({ id: "n", dueDate: "2026-12-15", amount: null }),
        makeRecord({ id: "z", dueDate: "2026-12-15", amount: 0 }),
        makeRecord({ id: "v", dueDate: "2026-12-15", amount: 300 }),
      ],
      TODAY,
    )
    expect(summary.thisWeekAmount).toBe(300)
    expect(summary.thisMonthAmount).toBe(300)
    expect(summary.overdue).toEqual({ count: 3, amount: 300 })
  })

  it("연체가 없으면 { count: 0, amount: 0 }이다", () => {
    const summary = summarizePayments([makeRecord({ dueDate: "2026-12-16", amount: 500 })], TODAY)
    expect(summary.overdue).toEqual({ count: 0, amount: 0 })
    expect(summary.thisWeekAmount).toBe(500)
  })

  it("입력 배열을 변경하지 않는다", () => {
    const snapshot = structuredClone(RECORDS)
    summarizePayments(RECORDS, TODAY)
    expect(RECORDS).toEqual(snapshot)
  })
})

describe("summarizePayments 주·월 경계", () => {
  // 모두 요청 상태. 금액이 2의 거듭제곱이라 합계로 포함된 날짜를 알 수 있다
  const BOUNDARY_RECORDS = [
    ["2026-11-30", 1],
    ["2026-12-01", 2],
    ["2026-12-13", 4],
    ["2026-12-14", 8], // 월
    ["2026-12-20", 16], // 일
    ["2026-12-21", 32], // 다음 주 월
    ["2026-12-27", 64], // 일
    ["2026-12-28", 128], // 월
    ["2026-12-31", 256], // 목 (월말·연말)
    ["2027-01-01", 512], // 금 (다음 달 1일)
    ["2027-01-03", 1024], // 일
    ["2027-01-04", 2048], // 다음 주 월
  ].map(([dueDate, amount]) => makeRecord({ id: `d-${dueDate}`, dueDate: String(dueDate), amount: Number(amount) }))

  it.each([
    // [설명, 오늘, 주 합계, 월 합계, 연체 건수, 연체 금액]
    ["월요일(주 시작)", "2026-12-14", 8 + 16, 510, 3, 1 + 2 + 4],
    ["일요일(주 끝)", "2026-12-20", 8 + 16, 510, 4, 15],
    ["다음 주 월요일", "2026-12-21", 32 + 64, 510, 5, 31],
    ["월말·연말(목)", "2026-12-31", 128 + 256 + 512 + 1024, 510, 8, 255],
    ["연초(금)", "2027-01-01", 128 + 256 + 512 + 1024, 512 + 1024 + 2048, 9, 511],
  ] as const)("%s %s", (_, today, week, month, overdueCount, overdueAmount) => {
    const summary = summarizePayments(BOUNDARY_RECORDS, today)
    expect(summary.thisWeekAmount).toBe(week)
    expect(summary.thisMonthAmount).toBe(month)
    expect(summary.overdue).toEqual({ count: overdueCount, amount: overdueAmount })
  })

  it("주 시작(월)·끝(일)은 포함하고 다음 주 월요일은 제외한다", () => {
    const summary = summarizePayments(BOUNDARY_RECORDS, "2026-12-16")
    // 12/14(8) + 12/20(16) 포함, 12/13(4)·12/21(32) 제외
    expect(summary.thisWeekAmount).toBe(24)
  })

  it("월말은 포함하고 다음 달 1일은 제외한다", () => {
    const summary = summarizePayments(BOUNDARY_RECORDS, "2026-12-16")
    // 12/01 ~ 12/31: 2 + 4 + 8 + 16 + 32 + 64 + 128 + 256, 11/30(1)·1/1(512) 제외
    expect(summary.thisMonthAmount).toBe(510)
  })
})
