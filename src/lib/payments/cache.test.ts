import { beforeEach, describe, expect, it, vi } from "vitest"

import type { PaymentRecord } from "@/lib/payments/types"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

// unstable_cache는 Next 런타임 밖에서 동작하지 않으므로, 감싼 함수를 그대로 돌려주는 대역으로 바꿔
// 호출 인수(키·태그·수명)와 감싼 함수의 동작만 검증한다. 실제 캐시 적중은 개발 서버·T056에서 확인
const { unstableCache, revalidateTag, queryAllPaymentRecords, getDataSourceId } = vi.hoisted(() => ({
  getDataSourceId: vi.fn(() => "ds-current"),
  unstableCache: vi.fn((fn: () => Promise<unknown>) => fn),
  revalidateTag: vi.fn(),
  queryAllPaymentRecords: vi.fn(),
}))

vi.mock("next/cache", () => ({
  unstable_cache: unstableCache,
  revalidateTag,
}))

vi.mock("@/lib/notion/client", () => ({ getDataSourceId }))

vi.mock("@/lib/notion/payments-repository", () => ({
  queryAllPaymentRecords,
}))

import {
  PAYMENTS_CACHE_SECONDS,
  PAYMENTS_CACHE_TAG,
  expirePaymentsCache,
  getCachedPaymentRecords,
} from "@/lib/payments/cache"

// 캐시 함수는 모듈 로드 때 한 번 만들어진다. 설정상 테스트마다 모킹 호출 기록이 지워지므로 지금 저장해 둔다
const cacheCreationCalls = [...unstableCache.mock.calls]

const record: PaymentRecord = {
  id: "page-1",
  title: "11월 정산금",
  requester: "김요청",
  payee: "샘플상사",
  account: "국민 ***-1234",
  amount: 1_500_000,
  dueDate: "2026-12-13",
  status: "approved",
  category: "정산금",
  evidenceUrl: "https://example.com/evidence.pdf",
  rejectReason: "사유",
  processedDate: "2026-12-10",
  memo: "샘플 메모",
  lastEditedTime: "2026-12-14T01:23:00.000Z",
}

beforeEach(() => {
  queryAllPaymentRecords.mockReset()
  revalidateTag.mockClear()
})

describe("getCachedPaymentRecords", () => {
  it("모듈 로드 시 키 payments-records, 태그 payments, 60초로 캐시 함수를 만든다", () => {
    expect(PAYMENTS_CACHE_TAG).toBe("payments")
    expect(PAYMENTS_CACHE_SECONDS).toBe(60)
    expect(cacheCreationCalls).toHaveLength(1)
    expect(cacheCreationCalls[0]).toEqual([
      expect.any(Function),
      ["payments-records"],
      { tags: ["payments"], revalidate: 60 },
    ])
  })

  it("저장소 결과를 목록·집계용 필드만 남겨 반환한다", async () => {
    queryAllPaymentRecords.mockResolvedValueOnce([record])

    const records = await getCachedPaymentRecords()

    expect(records).toEqual([
      {
        id: "page-1",
        title: "11월 정산금",
        requester: "김요청",
        payee: "샘플상사",
        amount: 1_500_000,
        dueDate: "2026-12-13",
        status: "approved",
        category: "정산금",
        processedDate: "2026-12-10",
        lastEditedTime: "2026-12-14T01:23:00.000Z",
      },
    ])
    for (const key of ["account", "evidenceUrl", "memo", "rejectReason"]) {
      expect(Object.keys(records[0])).not.toContain(key)
    }
  })

  it("캐시 값은 JSON 직렬화 후에도 같다 (Date·함수 없음)", async () => {
    queryAllPaymentRecords.mockResolvedValueOnce([record])

    const records = await getCachedPaymentRecords()
    expect(JSON.parse(JSON.stringify(records))).toEqual(records)
  })

  it("빈 결과 → 빈 배열", async () => {
    queryAllPaymentRecords.mockResolvedValueOnce([])

    await expect(getCachedPaymentRecords()).resolves.toEqual([])
  })

  it("저장소 오류는 그대로 throw (unstable_cache는 throw한 결과를 저장하지 않음)", async () => {
    const error = new Error("notion down")
    queryAllPaymentRecords.mockRejectedValueOnce(error)

    await expect(getCachedPaymentRecords()).rejects.toBe(error)
  })
})

describe("getCachedPaymentRecords — data source ID", () => {
  it("현재 data source ID를 캐시 함수 인수(=캐시 키)로 넘기고 같은 ID로 조회한다", async () => {
    getDataSourceId.mockReturnValueOnce("ds-next")
    queryAllPaymentRecords.mockResolvedValueOnce([])

    await getCachedPaymentRecords()

    expect(queryAllPaymentRecords).toHaveBeenCalledWith("ds-next")
  })

  it("환경변수 오류는 Promise 거부로 전달된다 (Route Handler try/catch에서 처리)", async () => {
    const error = new Error("env missing")
    getDataSourceId.mockImplementationOnce(() => {
      throw error
    })

    await expect(getCachedPaymentRecords()).rejects.toBe(error)
    expect(queryAllPaymentRecords).not.toHaveBeenCalled()
  })
})

describe("expirePaymentsCache", () => {
  it("payments 태그를 { expire: 0 }으로 즉시 만료한다", () => {
    expirePaymentsCache()

    expect(revalidateTag).toHaveBeenCalledTimes(1)
    expect(revalidateTag).toHaveBeenCalledWith("payments", { expire: 0 })
  })
})
