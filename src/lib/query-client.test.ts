import { describe, expect, it } from "vitest"

import { ApiRequestError } from "@/lib/api/client"
import { getQueryClient, shouldRetryQuery } from "@/lib/query-client"

describe("shouldRetryQuery", () => {
  it.each([400, 401, 403, 404, 409, 422, 429, 499])("%i 응답은 첫 실패부터 재시도하지 않는다", (status) => {
    expect(shouldRetryQuery(0, new ApiRequestError("오류", status))).toBe(false)
  })

  it.each([500, 502, 503])("%i 응답은 3번까지 재시도한다", (status) => {
    const error = new ApiRequestError("서버 오류", status)

    expect(shouldRetryQuery(0, error)).toBe(true)
    expect(shouldRetryQuery(2, error)).toBe(true)
    expect(shouldRetryQuery(3, error)).toBe(false)
  })

  it("네트워크 오류 등 ApiRequestError가 아닌 오류도 3번까지 재시도한다", () => {
    const error = new TypeError("Failed to fetch")

    expect(shouldRetryQuery(0, error)).toBe(true)
    expect(shouldRetryQuery(3, error)).toBe(false)
  })
})

describe("getQueryClient", () => {
  it("기본 쿼리 옵션에 재시도 판단 함수가 들어 있다", () => {
    expect(getQueryClient().getDefaultOptions().queries?.retry).toBe(shouldRetryQuery)
  })
})
