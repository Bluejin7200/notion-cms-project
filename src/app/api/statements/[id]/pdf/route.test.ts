import { APIErrorCode, APIResponseError } from "@notionhq/client"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/statements/[id]/pdf/route"
import { getSession } from "@/lib/auth/get-session"
import { getStatement } from "@/lib/statements/data"
import { renderStatementPdf } from "@/lib/statements/pdf/render"
import type { PaymentStatement } from "@/lib/statements/types"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/statements/data", () => ({ getStatement: vi.fn() }))
vi.mock("@/lib/statements/pdf/render", () => ({ renderStatementPdf: vi.fn() }))
// 세션을 보지 않는다는 것을 확인하기 위한 감시용 모킹
vi.mock("@/lib/auth/get-session", () => ({ getSession: vi.fn() }))

const getStatementMock = vi.mocked(getStatement)
const renderMock = vi.mocked(renderStatementPdf)
const getSessionMock = vi.mocked(getSession)

const ID = "43589e5a-e306-81be-9350-c2c6bed2ca06"
const RAW_MESSAGE = "token ntn_secret_value_123 internal detail"
const NOT_FOUND_BODY = { message: "내역서를 찾을 수 없습니다." }
const PDF_BYTES = Buffer.from("%PDF-1.3 fake pdf body")

const STATEMENT: PaymentStatement = {
  title: "10월 디자인 외주 정산",
  requester: "김민수",
  payee: "Acme Studio",
  account: "국민 ***-1234",
  amount: 1_400_000,
  category: "정산금",
  dueDate: "2026-11-10",
  paidDate: "2026-11-10",
  issuedAt: "2026-12-20 22:30",
  expiresAt: "2027-01-19",
  statusLabel: "지급완료",
  fileName: "지급내역서_10월_디자인_외주_정산_20261110.pdf",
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

function callGet(query = "?t=valid.token") {
  const request = new NextRequest(`http://localhost/api/statements/${ID}/pdf${query}`)
  return GET(request, { params: Promise.resolve({ id: ID }) })
}

function expectPublicHeaders(response: Response) {
  expect(response.headers.get("cache-control")).toBe("private, no-store")
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow")
  expect(response.headers.get("referrer-policy")).toBe("no-referrer")
}

beforeEach(() => {
  vi.clearAllMocks()
  getStatementMock.mockResolvedValue({ kind: "ok", statement: STATEMENT })
  renderMock.mockResolvedValue(PDF_BYTES)
})

afterEach(() => {
  // console.error 감시(spyOn)를 원래대로
  vi.restoreAllMocks()
})

describe("GET /api/statements/[id]/pdf", () => {
  it("정상: 200 PDF와 다운로드 헤더, 세션 없이 동작", async () => {
    const response = await callGet()

    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/pdf")
    expect(response.headers.get("content-length")).toBe(String(PDF_BYTES.length))
    expect(response.headers.get("content-disposition")).toBe(
      "attachment; filename=\"statement-20261110.pdf\"; filename*=UTF-8''" +
        encodeURIComponent("지급내역서_10월_디자인_외주_정산_20261110.pdf"),
    )
    expectPublicHeaders(response)
    expect(Buffer.from(await response.arrayBuffer()).equals(PDF_BYTES)).toBe(true)
    expect(getStatementMock).toHaveBeenCalledWith(ID, "valid.token", expect.any(Date))
    expect(renderMock).toHaveBeenCalledWith(STATEMENT)
    expect(getSessionMock).not.toHaveBeenCalled()
  })

  it("처리일이 없으면 ASCII 대체 파일명은 statement.pdf", async () => {
    getStatementMock.mockResolvedValue({
      kind: "ok",
      statement: { ...STATEMENT, paidDate: null, fileName: "지급내역서_10월_디자인_외주_정산.pdf" },
    })

    const response = await callGet()

    expect(response.headers.get("content-disposition")).toContain('filename="statement.pdf"')
  })

  describe("실패는 원인과 관계없이 같은 404 본문", () => {
    it.each([
      ["t 누락", ""],
      ["t 빈 문자열", "?t="],
    ])("%s → 404, 조회·렌더 미호출", async (_label, query) => {
      const response = await callGet(query)

      expect(response.status).toBe(404)
      expect(await response.json()).toEqual(NOT_FOUND_BODY)
      expectPublicHeaders(response)
      expect(getStatementMock).not.toHaveBeenCalled()
      expect(renderMock).not.toHaveBeenCalled()
    })

    it("조회 결과 not-found(위조·만료·지급완료 아님 등) → 404, 렌더 미호출", async () => {
      getStatementMock.mockResolvedValue({ kind: "not-found" })

      const response = await callGet()

      expect(response.status).toBe(404)
      expect(await response.json()).toEqual(NOT_FOUND_BODY)
      expect(renderMock).not.toHaveBeenCalled()
    })

    it("Notion object_not_found → 같은 404 본문", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {})
      getStatementMock.mockRejectedValue(notionError(APIErrorCode.ObjectNotFound, 404))

      const response = await callGet()

      expect(response.status).toBe(404)
      expect(await response.json()).toEqual(NOT_FOUND_BODY)
    })
  })

  it.each([
    ["429 rate_limited → 503", APIErrorCode.RateLimited, 429, 503],
    ["401 unauthorized → 502", APIErrorCode.Unauthorized, 401, 502],
    ["503 service_unavailable → 502", APIErrorCode.ServiceUnavailable, 503, 502],
    ["409 conflict_error → 502", APIErrorCode.ConflictError, 409, 502],
  ])("Notion %s, 원문·내부 문구 없이 고정 안내", async (_label, code, status, expected) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    getStatementMock.mockRejectedValue(notionError(code, status))

    const response = await callGet()
    const text = await response.text()

    expect(response.status).toBe(expected)
    expect(JSON.parse(text)).toEqual({ message: "내역서를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요." })
    expect(text).not.toContain("ntn_secret_value_123")
    expectPublicHeaders(response)
    expect(renderMock).not.toHaveBeenCalled()
  })

  it("렌더 실패 → 500 고정 문구, 원문은 응답·로그에 없음", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    renderMock.mockRejectedValue(new TypeError(RAW_MESSAGE))

    const response = await callGet()

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ message: "PDF를 만들지 못했습니다. 잠시 후 다시 시도해 주세요." })
    expectPublicHeaders(response)
    expect(consoleError).toHaveBeenCalledWith("[statements] PDF 생성 실패", "TypeError")
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("ntn_secret_value_123")
  })
})
