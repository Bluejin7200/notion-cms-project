import { beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/payments/refresh/route"
import { getSession } from "@/lib/auth/get-session"
import { expirePaymentsCache } from "@/lib/payments/cache"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/get-session", () => ({ getSession: vi.fn() }))
vi.mock("@/lib/payments/cache", () => ({ expirePaymentsCache: vi.fn() }))

const getSessionMock = vi.mocked(getSession)
const expireMock = vi.mocked(expirePaymentsCache)

beforeEach(() => {
  vi.clearAllMocks()
  getSessionMock.mockResolvedValue({ email: "demo@example.com", name: "데모" })
  expireMock.mockImplementation(() => {})
})

describe("POST /api/payments/refresh", () => {
  it("세션이 없으면 401이고 캐시를 만료하지 않는다", async () => {
    getSessionMock.mockResolvedValue(null)

    const response = await POST()

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ message: "로그인이 필요합니다." })
    expect(expireMock).not.toHaveBeenCalled()
  })

  it("로그인 상태면 캐시를 1회 만료하고 200 { ok: true }", async () => {
    const response = await POST()

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(expireMock).toHaveBeenCalledTimes(1)
  })

  it("만료 함수가 실패하면 500 + 한국어 메시지, 원문은 응답·로그에 없음", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    expireMock.mockImplementation(() => {
      throw new Error("internal secret detail")
    })

    const response = await POST()
    const text = await response.text()

    expect(response.status).toBe(500)
    expect(JSON.parse(text)).toEqual({ message: "새로고침하지 못했습니다. 잠시 후 다시 시도해주세요." })
    expect(text).not.toContain("internal secret detail")
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("internal secret detail")
    consoleError.mockRestore()
  })
})
