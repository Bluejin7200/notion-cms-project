import { beforeEach, describe, expect, it, vi } from "vitest"

import { ApiRequestError, apiPost } from "@/lib/api/client"
import {
  getStatementLinkErrorMessage,
  issueStatementLink,
  STATEMENT_LINK_MESSAGES,
  toStatementUrl,
} from "@/lib/api/statements"

// apiPost만 모킹하고 ApiRequestError 등은 실제 구현 사용
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>()
  return { ...actual, apiPost: vi.fn() }
})

const apiPostMock = vi.mocked(apiPost)

beforeEach(() => {
  vi.clearAllMocks()
})

describe("toStatementUrl", () => {
  it("경로를 origin 기준 절대 주소로", () => {
    expect(toStatementUrl("/statements/a?t=x", "http://localhost:3000")).toBe(
      "http://localhost:3000/statements/a?t=x",
    )
  })

  it("origin 끝에 /가 있어도 중복되지 않는다", () => {
    expect(toStatementUrl("/statements/a?t=x", "https://example.vercel.app/")).toBe(
      "https://example.vercel.app/statements/a?t=x",
    )
  })

  it("토큰의 인코딩을 그대로 유지한다", () => {
    expect(toStatementUrl("/statements/a%2Fb?t=x.y_z-1", "http://localhost:3000")).toBe(
      "http://localhost:3000/statements/a%2Fb?t=x.y_z-1",
    )
  })
})

describe("issueStatementLink", () => {
  it("id를 인코딩해 발급 API에 POST", async () => {
    apiPostMock.mockResolvedValue({ path: "/statements/a?t=x", expiresAt: "2027-01-19T03:00:00.000Z" })

    await issueStatementLink("a/b c")

    expect(apiPostMock).toHaveBeenCalledWith("/api/payments/a%2Fb%20c/statement-link")
  })

  it("응답을 그대로 돌려준다", async () => {
    const body = { path: "/statements/a?t=x", expiresAt: "2027-01-19T03:00:00.000Z" }
    apiPostMock.mockResolvedValue(body)

    expect(await issueStatementLink("a")).toEqual(body)
  })
})

describe("getStatementLinkErrorMessage", () => {
  it.each([
    ["422 지급완료 아님 → 재조회", new ApiRequestError("x", 422), STATEMENT_LINK_MESSAGES.notPaid, true],
    ["404 없는 건 → 재조회", new ApiRequestError("x", 404), STATEMENT_LINK_MESSAGES.notFound, true],
    ["401 로그인 만료", new ApiRequestError("x", 401), STATEMENT_LINK_MESSAGES.unauthorized, false],
    ["503 서버 메시지 그대로", new ApiRequestError("요청이 많아 잠시 후 다시 시도해 주세요.", 503), "요청이 많아 잠시 후 다시 시도해 주세요.", false],
    ["서버 메시지 없음 → 기본 문구", new ApiRequestError("", 502), STATEMENT_LINK_MESSAGES.fallback, false],
    ["네트워크 오류 → 기본 문구", new TypeError("Failed to fetch"), STATEMENT_LINK_MESSAGES.fallback, false],
  ])("%s", (_label, error, message, refetch) => {
    expect(getStatementLinkErrorMessage(error)).toEqual({ message, refetch })
  })

  it("422 문구는 서버 문구와 같다", () => {
    expect(STATEMENT_LINK_MESSAGES.notPaid).toBe("지급완료 건만 내역서를 발급할 수 있습니다.")
  })
})
