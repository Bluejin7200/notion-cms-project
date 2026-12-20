import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/statements/pdf-check/route"
import { getSession } from "@/lib/auth/get-session"
import { renderSamplePdf } from "@/lib/statements/pdf/render"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/get-session", () => ({ getSession: vi.fn() }))
vi.mock("@/lib/statements/pdf/render", () => ({ renderSamplePdf: vi.fn() }))

const getSessionMock = vi.mocked(getSession)
const renderMock = vi.mocked(renderSamplePdf)

const FAKE_PDF = Buffer.from("%PDF-1.3 fake")

beforeEach(() => {
  vi.clearAllMocks()
  getSessionMock.mockResolvedValue({ email: "demo@example.com", name: "데모" })
  renderMock.mockResolvedValue(FAKE_PDF)
})

describe("GET /api/statements/pdf-check", () => {
  it("세션이 없으면 401이고 PDF를 만들지 않는다", async () => {
    getSessionMock.mockResolvedValue(null)

    const response = await GET()

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ message: "로그인이 필요합니다." })
    expect(renderMock).not.toHaveBeenCalled()
  })

  it("로그인 상태면 200 PDF와 다운로드·캐시 금지 헤더를 보낸다", async () => {
    const response = await GET()

    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/pdf")
    expect(response.headers.get("content-disposition")).toBe(
      "attachment; filename=\"pdf-check.pdf\"; filename*=UTF-8''PDF%ED%99%95%EC%9D%B8%EC%9A%A9_%EC%83%98%ED%94%8C.pdf",
    )
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    expect(Buffer.from(await response.arrayBuffer())).toEqual(FAKE_PDF)
    expect(renderMock).toHaveBeenCalledTimes(1)
  })

  it("렌더가 실패하면 500 고정 문구, 원문은 응답·로그에 없음", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    renderMock.mockRejectedValue(new Error("internal font path /secret"))

    const response = await GET()
    const text = await response.text()

    expect(response.status).toBe(500)
    expect(JSON.parse(text)).toEqual({ message: "PDF를 만들지 못했습니다. 잠시 후 다시 시도해주세요." })
    expect(text).not.toContain("/secret")
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("/secret")
    consoleError.mockRestore()
  })
})
