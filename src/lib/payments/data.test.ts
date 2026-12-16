import { beforeEach, describe, expect, it, vi } from "vitest"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

const { getCachedPaymentRecords, getPaymentRecord } = vi.hoisted(() => ({
  getCachedPaymentRecords: vi.fn(),
  getPaymentRecord: vi.fn(),
}))

vi.mock("@/lib/payments/cache", () => ({ getCachedPaymentRecords }))
vi.mock("@/lib/notion/payments-repository", () => ({ getPaymentRecord }))

import { findPaymentRecord, listPaymentRecords } from "@/lib/payments/data"

beforeEach(() => {
  getCachedPaymentRecords.mockReset()
  getPaymentRecord.mockReset()
})

describe("listPaymentRecords", () => {
  it("60초 캐시 함수 결과를 그대로 반환하고 단건 조회는 쓰지 않는다", async () => {
    const records = [{ id: "p1" }]
    getCachedPaymentRecords.mockResolvedValueOnce(records)

    await expect(listPaymentRecords()).resolves.toBe(records)
    expect(getCachedPaymentRecords).toHaveBeenCalledTimes(1)
    expect(getPaymentRecord).not.toHaveBeenCalled()
  })

  it("오류는 그대로 전파한다 (응답 매핑은 Route Handler)", async () => {
    const error = new Error("notion down")
    getCachedPaymentRecords.mockRejectedValueOnce(error)

    await expect(listPaymentRecords()).rejects.toBe(error)
  })
})

describe("findPaymentRecord", () => {
  it("캐시를 거치지 않고 Notion 단건 조회를 호출한다", async () => {
    const record = { id: "p1" }
    getPaymentRecord.mockResolvedValueOnce(record)

    await expect(findPaymentRecord("p1")).resolves.toBe(record)
    expect(getPaymentRecord).toHaveBeenCalledWith("p1")
    expect(getCachedPaymentRecords).not.toHaveBeenCalled()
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
