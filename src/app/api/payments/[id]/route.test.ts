import { APIErrorCode, APIResponseError } from "@notionhq/client"
import { NextRequest } from "next/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/payments/[id]/route"
import { getSession } from "@/lib/auth/get-session"
import { findPaymentRecord } from "@/lib/payments/data"
import type { PaymentDetail, PaymentRecord } from "@/lib/payments/types"

// server-only는 react-server 조건이 없는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/get-session", () => ({ getSession: vi.fn() }))
vi.mock("@/lib/payments/data", () => ({ findPaymentRecord: vi.fn() }))

const getSessionMock = vi.mocked(getSession)
const findPaymentRecordMock = vi.mocked(findPaymentRecord)

// 고정 시각: KST 2026-11-15 10:00 (UTC 01:00)
const NOW = new Date("2026-11-15T01:00:00.000Z")
const ID = "00000000-0000-4000-8000-000000000001"

function record(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: ID,
    title: "11월 정산금",
    requester: "김민준",
    payee: "한빛출판",
    account: "국민 ***-1234",
    amount: 100_000,
    dueDate: "2026-11-20",
    status: "requested",
    category: "정산금",
    evidenceUrl: "https://example.com/evidence",
    rejectReason: "",
    processedDate: null,
    memo: "메모",
    lastEditedTime: "2026-11-01T00:00:00.000Z",
    notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
    ...overrides,
  }
}

function get(id = ID) {
  return GET(new NextRequest(`http://localhost/api/payments/${id}`), {
    params: Promise.resolve({ id }),
  })
}

async function getJson(id = ID) {
  const response = await get(id)
  const text = await response.text()
  return { status: response.status, text, body: JSON.parse(text) as PaymentDetail }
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
  findPaymentRecordMock.mockResolvedValue(record())
})

describe("GET /api/payments/[id] 인증", () => {
  it("세션이 없으면 401이고 데이터 함수를 호출하지 않는다", async () => {
    getSessionMock.mockResolvedValue(null)

    const response = await get()

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ message: "로그인이 필요합니다." })
    expect(findPaymentRecordMock).not.toHaveBeenCalled()
  })
})

describe("GET /api/payments/[id] 조회", () => {
  it("params의 id로 조회한다", async () => {
    await get("abc-123")

    expect(findPaymentRecordMock).toHaveBeenCalledWith("abc-123")
  })

  it("없는 ID는 404와 안내 메시지", async () => {
    findPaymentRecordMock.mockResolvedValue(null)

    const response = await get("missing")

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ message: "지급 요청을 찾을 수 없습니다." })
  })

  it("존재하는 ID는 200과 상세 전체 필드", async () => {
    const { status, body } = await getJson()

    expect(status).toBe(200)
    expect(body).toEqual({
      id: ID,
      title: "11월 정산금",
      requester: "김민준",
      payee: "한빛출판",
      account: "국민 ***-1234",
      accountMaskWarning: false,
      amount: 100_000,
      dueDate: "2026-11-20",
      status: "requested",
      category: "정산금",
      evidence: { kind: "valid", url: "https://example.com/evidence" },
      rejectReason: "",
      processedDate: null,
      memo: "메모",
      lastEditedTime: "2026-11-01T00:00:00.000Z",
      notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
      isOverdue: false,
    })
  })

  it("원본 evidenceUrl 키를 응답에 담지 않는다", async () => {
    const { body } = await getJson()

    expect(body).not.toHaveProperty("evidenceUrl")
  })
})

describe("GET /api/payments/[id] 계좌 마스킹 (F008)", () => {
  it("비마스킹 계좌는 가림 처리 + 경고, 응답 어디에도 원문이 없다", async () => {
    findPaymentRecordMock.mockResolvedValue(record({ account: "국민 123-456-789012" }))

    const { body, text } = await getJson()

    expect(body.account).toBe("(가려짐)")
    expect(body.accountMaskWarning).toBe(true)
    expect(text).not.toContain("123-456-789012")
    expect(text).not.toContain("789012")
  })

  it("빈 계좌는 빈 값, 경고 없음", async () => {
    findPaymentRecordMock.mockResolvedValue(record({ account: "" }))

    const { body } = await getJson()

    expect(body.account).toBe("")
    expect(body.accountMaskWarning).toBe(false)
  })
})

describe("GET /api/payments/[id] 증빙 판정", () => {
  it("javascript: 주소는 invalid이고 원문을 담지 않는다", async () => {
    findPaymentRecordMock.mockResolvedValue(record({ evidenceUrl: "javascript:alert(1)" }))

    const { body, text } = await getJson()

    expect(body.evidence).toEqual({ kind: "invalid" })
    expect(text).not.toContain("javascript:")
  })

  it("증빙이 없으면 none", async () => {
    findPaymentRecordMock.mockResolvedValue(record({ evidenceUrl: null }))

    const { body } = await getJson()

    expect(body.evidence).toEqual({ kind: "none" })
  })
})

describe("GET /api/payments/[id] 연체 (KST 오늘 2026-11-15)", () => {
  it("예정일이 지난 요청 건은 연체", async () => {
    findPaymentRecordMock.mockResolvedValue(record({ dueDate: "2026-11-14" }))

    expect((await getJson()).body.isOverdue).toBe(true)
  })

  it("예정일이 오늘이면 연체 아님", async () => {
    findPaymentRecordMock.mockResolvedValue(record({ dueDate: "2026-11-15" }))

    expect((await getJson()).body.isOverdue).toBe(false)
  })

  it("예정일이 지났어도 반려 건은 연체 아님", async () => {
    findPaymentRecordMock.mockResolvedValue(
      record({ dueDate: "2026-11-10", status: "rejected", rejectReason: "중복" }),
    )

    const { body } = await getJson()

    expect(body.isOverdue).toBe(false)
    expect(body.rejectReason).toBe("중복")
  })

  it("UTC 기준으로는 전날인 시각에도 KST 날짜로 판단한다", async () => {
    // UTC 2026-11-14 15:30 = KST 2026-11-15 00:30
    vi.setSystemTime(new Date("2026-11-14T15:30:00.000Z"))
    findPaymentRecordMock.mockResolvedValue(record({ dueDate: "2026-11-14" }))

    expect((await getJson()).body.isOverdue).toBe(true)
    vi.setSystemTime(NOW)
  })
})

describe("GET /api/payments/[id] Notion 오류", () => {
  it.each([
    ["403 restricted_resource", notionError(APIErrorCode.RestrictedResource, 403), 502, "Notion 연결을 확인해 주세요."],
    ["400 validation_error (잘못된 ID 형식)", notionError(APIErrorCode.ValidationError, 400), 404, "지급 요청을 찾을 수 없습니다."],
    ["429 rate_limited", notionError(APIErrorCode.RateLimited, 429), 503, "요청이 많아 잠시 후 다시 시도해 주세요."],
    ["일반 Error", new Error(RAW_MESSAGE), 502, "Notion 조회에 실패했습니다."],
  ])("%s → %i", async (_label, error, status, message) => {
    findPaymentRecordMock.mockRejectedValue(error)

    const response = await get()
    const text = await response.text()

    expect(response.status).toBe(status)
    expect(JSON.parse(text)).toEqual({ message })
    expect(text).not.toContain("ntn_secret_value_123")
    expect(text).not.toContain("1f2e3d4c-0000-4000-8000-000000000000")
  })
})
