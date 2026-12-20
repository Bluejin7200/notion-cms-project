import { beforeEach, describe, expect, it, vi } from "vitest"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

const { getCachedPaymentsSnapshot, getPaymentRecord } = vi.hoisted(() => ({
  getCachedPaymentsSnapshot: vi.fn(),
  getPaymentRecord: vi.fn(),
}))

vi.mock("@/lib/payments/cache", () => ({ getCachedPaymentsSnapshot }))
vi.mock("@/lib/notion/payments-repository", () => ({ getPaymentRecord }))

import { findPaymentRecord, listPaymentRecords, listPaymentsSnapshot } from "@/lib/payments/data"

beforeEach(() => {
  getCachedPaymentsSnapshot.mockReset()
  getPaymentRecord.mockReset()
})

describe("listPaymentsSnapshot", () => {
  it("60초 캐시 스냅샷(레코드 + 조회 시각)을 그대로 반환하고 단건 조회는 쓰지 않는다", async () => {
    const snapshot = { records: [{ id: "p1" }], fetchedAt: "2026-12-21T00:00:00.000Z" }
    getCachedPaymentsSnapshot.mockResolvedValueOnce(snapshot)

    await expect(listPaymentsSnapshot()).resolves.toBe(snapshot)
    expect(getCachedPaymentsSnapshot).toHaveBeenCalledTimes(1)
    expect(getPaymentRecord).not.toHaveBeenCalled()
  })

  it("오류는 그대로 전파한다 (응답 매핑은 Route Handler)", async () => {
    const error = new Error("notion down")
    getCachedPaymentsSnapshot.mockRejectedValueOnce(error)

    await expect(listPaymentsSnapshot()).rejects.toBe(error)
  })
})

describe("listPaymentRecords", () => {
  it("같은 캐시 스냅샷의 레코드만 반환한다 (CSV 내보내기용)", async () => {
    const records = [{ id: "p1" }]
    getCachedPaymentsSnapshot.mockResolvedValueOnce({ records, fetchedAt: "2026-12-21T00:00:00.000Z" })

    await expect(listPaymentRecords()).resolves.toBe(records)
    expect(getPaymentRecord).not.toHaveBeenCalled()
  })

  it("오류는 그대로 전파한다", async () => {
    const error = new Error("notion down")
    getCachedPaymentsSnapshot.mockRejectedValueOnce(error)

    await expect(listPaymentRecords()).rejects.toBe(error)
  })
})

describe("findPaymentRecord", () => {
  it("캐시를 거치지 않고 Notion 단건 조회를 호출한다", async () => {
    const record = { id: "p1" }
    getPaymentRecord.mockResolvedValueOnce(record)

    await expect(findPaymentRecord("p1")).resolves.toBe(record)
    expect(getPaymentRecord).toHaveBeenCalledWith("p1")
    expect(getCachedPaymentsSnapshot).not.toHaveBeenCalled()
  })

  it("없으면 null", async () => {
    getPaymentRecord.mockResolvedValueOnce(null)

    await expect(findPaymentRecord("missing")).resolves.toBeNull()
  })

  it("오류는 그대로 전파한다", async () => {
    const error = new Error("forbidden")
    getPaymentRecord.mockRejectedValueOnce(error)

    await expect(findPaymentRecord("p1")).rejects.toBe(error)
  })
})
