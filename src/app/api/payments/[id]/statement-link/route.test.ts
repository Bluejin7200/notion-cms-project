import { APIErrorCode, APIResponseError } from "@notionhq/client"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/payments/[id]/statement-link/route"
import { getSession } from "@/lib/auth/get-session"
import { findPaymentRecord } from "@/lib/payments/data"
import type { PaymentRecord, PaymentStatusOrUnknown } from "@/lib/payments/types"
import { verifyStatementToken } from "@/lib/statements/token"
import type { StatementLinkResponse } from "@/lib/statements/types"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/get-session", () => ({ getSession: vi.fn() }))
vi.mock("@/lib/payments/data", () => ({ findPaymentRecord: vi.fn() }))

const getSessionMock = vi.mocked(getSession)
const findMock = vi.mocked(findPaymentRecord)

const ID = "43589e5a-e306-8126-b958-ea825723a0b9"
const RAW_MESSAGE = "token ntn_secret_value_123 id 1f2e3d4c-0000-4000-8000-000000000000"

function makeRecord(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: ID,
    title: "웹사이트 유지보수 용역비",
    requester: "김민수",
    payee: "주식회사 한빛",
    account: "국민 ***-1234",
    amount: 1_500_000,
    dueDate: "2026-12-15",
    status: "paid",
    category: "용역비",
    evidenceUrl: null,
    rejectReason: "",
    processedDate: "2026-12-18",
    memo: "",
    lastEditedTime: "2026-12-18T05:00:00.000Z",
    notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
    ...overrides,
  }
}

function notionError(code: APIErrorCode, status: number) {
  return new APIResponseError({
    code,
    status,
    message: RAW_MESSAGE,
    headers: {},
    rawBodyText: RAW_MESSAGE,
    additional_data: undefined,
    request_id: undefined,
  })
}

function callPost(id = ID) {
  const request = new NextRequest(`http://localhost/api/payments/${id}/statement-link`, { method: "POST" })
  return POST(request, { params: Promise.resolve({ id }) })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("SESSION_SECRET", "s".repeat(32))
  getSessionMock.mockResolvedValue({ email: "demo@example.com", name: "데모" })
  findMock.mockResolvedValue(makeRecord())
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("POST /api/payments/[id]/statement-link", () => {
  it("미인증 → 401, Notion 미호출", async () => {
    getSessionMock.mockResolvedValue(null)

    const response = await callPost()

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ message: "로그인이 필요합니다." })
    expect(findMock).not.toHaveBeenCalled()
  })

  it("없는 건 → 404", async () => {
    findMock.mockResolvedValue(null)

    const response = await callPost()

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ message: "지급 요청을 찾을 수 없습니다." })
  })

  it.each<PaymentStatusOrUnknown>(["requested", "approved", "rejected", "unknown"])(
    "상태 %s → 422",
    async (status) => {
      findMock.mockResolvedValue(makeRecord({ status }))

      const response = await callPost()

      expect(response.status).toBe(422)
      expect(await response.json()).toEqual({ message: "지급완료 건만 내역서를 발급할 수 있습니다." })
    },
  )

  it("지급완료 → 200 { path, expiresAt }, path의 토큰이 검증을 통과", async () => {
    const before = Date.now()
    const response = await callPost()
    const body = (await response.json()) as StatementLinkResponse

    expect(response.status).toBe(200)
    expect(Object.keys(body).sort()).toEqual(["expiresAt", "path"])
    expect(body.path.startsWith(`/statements/${ID}?t=`)).toBe(true)
    expect(new Date(body.expiresAt).toISOString()).toBe(body.expiresAt)

    // 만료는 발급 시점 + 30일 (초 단위로 내림)
    const thirtyDays = 30 * 24 * 60 * 60 * 1000
    expect(new Date(body.expiresAt).getTime()).toBeGreaterThan(before + thirtyDays - 1000)
    expect(new Date(body.expiresAt).getTime()).toBeLessThanOrEqual(Date.now() + thirtyDays)

    const token = new URL(body.path, "http://localhost").searchParams.get("t")
    expect(verifyStatementToken(token, ID)).not.toBeNull()
  })

  it("토큰 id는 Notion 레코드의 id로 고정 (경로에 하이픈 없는 id를 보내도 정규 id로 발급)", async () => {
    const compactId = ID.replaceAll("-", "")

    const response = await callPost(compactId)
    const body = (await response.json()) as StatementLinkResponse

    expect(body.path.startsWith(`/statements/${ID}?t=`)).toBe(true)
  })

  it.each([
    ["429 rate_limited → 503", APIErrorCode.RateLimited, 429, 503],
    ["401 unauthorized → 502", APIErrorCode.Unauthorized, 401, 502],
    ["validation_error → 404", APIErrorCode.ValidationError, 400, 404],
  ])("Notion %s, 원문 메시지 미노출", async (_label, code, status, expected) => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    findMock.mockRejectedValue(notionError(code, status))

    const response = await callPost()
    const text = await response.text()

    expect(response.status).toBe(expected)
    expect(text).not.toContain("ntn_secret_value_123")
    consoleError.mockRestore()
  })
})
