import { describe, expect, it, vi } from "vitest"

import { getKstMonthRange, getKstWeekRange, isDateInRange, isKstDateString } from "@/lib/date-kst"
import { createMockPaymentRecords } from "@/lib/mock/payments"
import { findPaymentRecord, listPaymentRecords } from "@/lib/payments/data"
import { isMaskedAccount, isOverdue } from "@/lib/payments/rules"

// server-only는 react-server 조건이 없는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

const TODAY = "2026-11-15"

describe("createMockPaymentRecords", () => {
  const records = createMockPaymentRecords(TODAY)

  it("30건을 반환하고 id가 중복되지 않는다", () => {
    expect(records).toHaveLength(30)
    expect(new Set(records.map((record) => record.id)).size).toBe(30)
  })

  it("id는 UUID 형태다", () => {
    for (const record of records) {
      expect(record.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    }
  })

  it("같은 today면 같은 결과를 반환한다", () => {
    expect(createMockPaymentRecords(TODAY)).toEqual(records)
  })

  it("상태별 건수: 요청 10 / 승인 8 / 지급완료 6 / 반려 5 / 알 수 없음 1", () => {
    const count = (status: string) => records.filter((record) => record.status === status).length

    expect(count("requested")).toBe(10)
    expect(count("approved")).toBe(8)
    expect(count("paid")).toBe(6)
    expect(count("rejected")).toBe(5)
    expect(count("unknown")).toBe(1)
  })

  it("연체는 요청 2·승인 2이고, 연체 날짜인 반려 건은 연체가 아니다", () => {
    const overdue = records.filter((record) => isOverdue(record, TODAY))

    expect(overdue.filter((record) => record.status === "requested")).toHaveLength(2)
    expect(overdue.filter((record) => record.status === "approved")).toHaveLength(2)
    expect(overdue).toHaveLength(4)

    const pastRejected = records.filter(
      (record) => record.status === "rejected" && record.dueDate !== null && record.dueDate < TODAY,
    )
    expect(pastRejected).toHaveLength(1)
  })

  it("빈 예정일 2건, 비마스킹 계좌 1건", () => {
    expect(records.filter((record) => record.dueDate === null)).toHaveLength(2)
    expect(records.filter((record) => !isMaskedAccount(record.account))).toHaveLength(1)
  })

  it("증빙: javascript: 1건, http 1건 이상, 빈 값 1건 이상", () => {
    const urls = records.map((record) => record.evidenceUrl)

    expect(urls.filter((url) => url?.startsWith("javascript:"))).toHaveLength(1)
    expect(urls.filter((url) => url?.startsWith("http://")).length).toBeGreaterThan(0)
    expect(urls.filter((url) => url?.startsWith("https://")).length).toBeGreaterThan(0)
    expect(urls.filter((url) => url === null).length).toBeGreaterThan(0)
  })

  it("검색 확인용 수령처 Acme Studio가 있다", () => {
    expect(records.some((record) => record.payee === "Acme Studio")).toBe(true)
  })

  it("반려 건은 모두 반려 사유와 처리일이 있다", () => {
    for (const record of records.filter((item) => item.status === "rejected")) {
      expect(record.rejectReason).not.toBe("")
      expect(record.processedDate).not.toBeNull()
    }
  })

  it("메모가 있는 건이 있다", () => {
    expect(records.some((record) => record.memo !== "")).toBe(true)
  })

  it.each(["2026-11-15", "2026-11-16", "2026-11-22", "2026-11-30", "2026-12-31", "2028-02-29"])(
    "today=%s: 미지급 건이 이번 주·이번 달·다음 달에 모두 존재한다",
    (today) => {
      const unpaid = createMockPaymentRecords(today).filter(
        (record) =>
          (record.status === "requested" || record.status === "approved") &&
          record.dueDate !== null &&
          record.dueDate >= today,
      )
      const week = getKstWeekRange(today)
      const month = getKstMonthRange(today)
      const dates = unpaid.map((record) => record.dueDate ?? "")

      expect(dates.some((date) => isDateInRange(date, week))).toBe(true)
      expect(dates.some((date) => isDateInRange(date, month))).toBe(true)
      expect(dates.some((date) => date > month.end)).toBe(true)
    },
  )

  it.each(["2026-11-30", "2026-12-31", "2028-02-29"])("today=%s(월말)여도 날짜가 모두 유효한 YYYY-MM-DD", (today) => {
    for (const record of createMockPaymentRecords(today)) {
      for (const date of [record.dueDate, record.processedDate]) {
        if (date !== null) expect(isKstDateString(date)).toBe(true)
      }
    }
  })

  it("lastEditedTime은 today와 무관한 고정 ISO 문자열이다", () => {
    const other = createMockPaymentRecords("2027-03-01")

    expect(other.map((record) => record.lastEditedTime)).toEqual(
      records.map((record) => record.lastEditedTime),
    )
    for (const record of records) {
      expect(new Date(record.lastEditedTime).toISOString()).toBe(record.lastEditedTime)
    }
  })
})

describe("payments data.ts", () => {
  it("listPaymentRecords는 30건을 반환한다", async () => {
    await expect(listPaymentRecords()).resolves.toHaveLength(30)
  })

  it("findPaymentRecord는 존재 ID면 레코드, 없는 ID면 null", async () => {
    const [first] = await listPaymentRecords()

    await expect(findPaymentRecord(first?.id ?? "")).resolves.toEqual(first)
    await expect(findPaymentRecord("없는-ID")).resolves.toBeNull()
  })
})
