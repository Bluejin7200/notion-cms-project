import { APIErrorCode, APIResponseError } from "@notionhq/client"
import { NextRequest } from "next/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/payments/[id]/status/route"
import { getSession } from "@/lib/auth/get-session"
import {
  PaymentConflictError,
  PaymentNotFoundError,
  PaymentTransitionError,
} from "@/lib/notion/errors"
import { expirePaymentsCache } from "@/lib/payments/cache"
import type { PaymentDetail } from "@/lib/payments/types"
import { updatePaymentStatus } from "@/lib/payments/update-status"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/get-session", () => ({ getSession: vi.fn() }))
vi.mock("@/lib/payments/update-status", () => ({ updatePaymentStatus: vi.fn() }))
vi.mock("@/lib/payments/cache", () => ({ expirePaymentsCache: vi.fn() }))

const getSessionMock = vi.mocked(getSession)
const updateMock = vi.mocked(updatePaymentStatus)
const expireMock = vi.mocked(expirePaymentsCache)

// 고정 시각: KST 2026-11-15 10:00 (UTC 01:00)
const NOW = new Date("2026-11-15T01:00:00.000Z")
const ID = "00000000-0000-4000-8000-000000000001"
const LAST_EDITED = "2026-11-01T00:00:00.000Z"

const DETAIL: PaymentDetail = {
  id: ID,
  title: "11월 정산금",
  requester: "김민준",
  payee: "한빛출판",
  account: "국민 ***-1234",
  accountMaskWarning: false,
  amount: 100_000,
  dueDate: "2026-11-20",
  status: "approved",
  category: "정산금",
  evidence: { kind: "valid", url: "https://example.com/evidence" },
  rejectReason: "",
  processedDate: "2026-11-15",
  memo: "메모",
  lastEditedTime: "2026-11-15T01:00:00.000Z",
  notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
  isOverdue: false,
}

// body가 문자열이면 그대로(잘못된 JSON 시험용), undefined면 본문 없음
function post(body: unknown, id = ID) {
  const init: { method: string; body?: string; headers?: Record<string, string> } = { method: "POST" }
  if (body !== undefined) {
    init.body = typeof body === "string" ? body : JSON.stringify(body)
    init.headers = { "content-type": "application/json" }
  }
  return POST(new NextRequest(`http://localhost/api/payments/${id}/status`, init), {
    params: Promise.resolve({ id }),
  })
}

async function postJson(body: unknown, id = ID) {
  const response = await post(body, id)
  const text = await response.text()
  return { status: response.status, text, body: JSON.parse(text) as unknown }
}

// Notion 오류 대역 (원문 메시지에 토큰·ID가 섞여도 응답 본문에 나오면 안 됨)
const RAW_MESSAGE = "token ntn_secret_value_123 id 1f2e3d4c-0000-4000-8000-000000000000"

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

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(NOW)
})

afterAll(() => {
  vi.useRealTimers()
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
  getSessionMock.mockResolvedValue({ email: "demo@example.com", name: "데모" })
  updateMock.mockResolvedValue(DETAIL)
  expireMock.mockImplementation(() => {})
})

describe("POST /api/payments/[id]/status — 인증", () => {
  it("세션이 없으면 401이고 서비스·캐시 만료를 호출하지 않는다", async () => {
    getSessionMock.mockResolvedValue(null)

    const { status, body } = await postJson({ action: "approve", lastEditedTime: LAST_EDITED })

    expect(status).toBe(401)
    expect(body).toEqual({ message: "로그인이 필요합니다." })
    expect(updateMock).not.toHaveBeenCalled()
    expect(expireMock).not.toHaveBeenCalled()
  })
})

describe("POST /api/payments/[id]/status — 입력 검증", () => {
  it.each([
    ["본문 없음", undefined],
    ["JSON 아님", "not-json{"],
    ["알 수 없는 동작", { action: "cancel", lastEditedTime: LAST_EDITED }],
    ["반려 사유 공백", { action: "reject", reason: "   ", lastEditedTime: LAST_EDITED }],
    ["반려 사유 누락", { action: "reject", lastEditedTime: LAST_EDITED }],
    ["반려 사유 2001자", { action: "reject", reason: "가".repeat(2001), lastEditedTime: LAST_EDITED }],
    ["lastEditedTime 누락", { action: "approve" }],
    ["lastEditedTime 형식 오류", { action: "approve", lastEditedTime: "어제" }],
  ])("%s → 400, 서비스 미호출", async (_name, input) => {
    const { status, body } = await postJson(input)

    expect(status).toBe(400)
    expect(body).toEqual({ message: expect.any(String) })
    expect(updateMock).not.toHaveBeenCalled()
    expect(expireMock).not.toHaveBeenCalled()
  })

  it("반려 사유 공백이면 사유 입력 안내 문구", async () => {
    const { body } = await postJson({ action: "reject", reason: "  ", lastEditedTime: LAST_EDITED })

    expect(body).toEqual({ message: "반려 사유를 입력해 주세요." })
  })
})

describe("POST /api/payments/[id]/status — 정상 처리", () => {
  it("승인: 200 + 갱신된 상세, 캐시 1회 만료", async () => {
    const { status, body } = await postJson({ action: "approve", lastEditedTime: LAST_EDITED })

    expect(status).toBe(200)
    expect(body).toEqual(DETAIL)
    expect(updateMock).toHaveBeenCalledTimes(1)
    expect(updateMock).toHaveBeenCalledWith({ id: ID, action: "approve", lastEditedTime: LAST_EDITED }, NOW)
    expect(expireMock).toHaveBeenCalledTimes(1)
  })

  it("반려: 사유는 trim된 값으로 서비스에 전달", async () => {
    await postJson({ action: "reject", reason: "  증빙 누락  ", lastEditedTime: LAST_EDITED })

    expect(updateMock).toHaveBeenCalledWith(
      { id: ID, action: "reject", reason: "증빙 누락", lastEditedTime: LAST_EDITED },
      NOW,
    )
  })

  it("본문의 id는 무시하고 경로의 id를 쓴다", async () => {
    await postJson({ action: "pay", lastEditedTime: LAST_EDITED, id: "other-id" })

    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ id: ID }), NOW)
  })

  it("캐시 만료가 실패해도 쓰기는 끝났으므로 200을 유지한다", async () => {
    expireMock.mockImplementation(() => {
      throw new Error("revalidate failed")
    })

    const { status, body } = await postJson({ action: "approve", lastEditedTime: LAST_EDITED })

    expect(status).toBe(200)
    expect(body).toEqual(DETAIL)
  })
})

describe("POST /api/payments/[id]/status — 실패", () => {
  it.each([
    ["없는 지급 요청", new PaymentNotFoundError(), 404, "지급 요청을 찾을 수 없습니다."],
    ["다른 곳에서 수정됨", new PaymentConflictError(), 409, "다른 곳에서 수정됨"],
    ["허용되지 않는 전이", new PaymentTransitionError(), 422, "현재 상태에서는 처리할 수 없습니다."],
    ["Notion rate_limited", notionError(APIErrorCode.RateLimited, 429), 503, "요청이 많아 잠시 후 다시 시도해 주세요."],
    ["Notion unauthorized", notionError(APIErrorCode.Unauthorized, 401), 502, "Notion 연결을 확인해 주세요."],
    ["Notion object_not_found", notionError(APIErrorCode.ObjectNotFound, 404), 404, "지급 요청을 찾을 수 없습니다."],
    ["예상 밖 오류", new Error(RAW_MESSAGE), 502, "Notion 조회에 실패했습니다."],
  ])("%s → %i, 캐시 만료 없음, 원문 미노출", async (_name, error, expectedStatus, message) => {
    updateMock.mockRejectedValue(error)

    const { status, text, body } = await postJson({ action: "approve", lastEditedTime: LAST_EDITED })

    expect(status).toBe(expectedStatus)
    expect(body).toEqual({ message })
    expect(text).not.toContain("ntn_secret_value_123")
    expect(expireMock).not.toHaveBeenCalled()
  })
})
