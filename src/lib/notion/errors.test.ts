import {
  APIErrorCode,
  APIResponseError,
  InvalidPathParameterError,
  RequestTimeoutError,
  UnknownHTTPResponseError,
} from "@notionhq/client"
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

import {
  HttpMappedError,
  NOTION_ERROR_MESSAGES,
  PaymentConflictError,
  PaymentNotFoundError,
  PaymentTransitionError,
  notionErrorResponse,
  toNotionHttpError,
} from "@/lib/notion/errors"

// 원문 메시지·본문에 섞여 들어올 수 있는 민감 값 (반환·로그에 나오면 안 됨)
const SECRET_TOKEN = "ntn_secret_token_abcdef1234567890"
const INTERNAL_ID = "1f2e3d4c-0000-4000-8000-000000000000"
const RAW_MESSAGE = `Could not find ${INTERNAL_ID} with token ${SECRET_TOKEN}`

function apiResponseError(code: APIErrorCode, status: number) {
  return new APIResponseError({
    code,
    status,
    message: RAW_MESSAGE,
    headers: {},
    rawBodyText: JSON.stringify({ message: RAW_MESSAGE }),
    additional_data: undefined,
    request_id: undefined,
  })
}

let consoleError: MockInstance<typeof console.error>

beforeEach(() => {
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
  consoleError.mockRestore()
})

describe("toNotionHttpError — Notion API 오류 코드", () => {
  it.each([
    [APIErrorCode.Unauthorized, 401, 502, NOTION_ERROR_MESSAGES.connection],
    [APIErrorCode.RestrictedResource, 403, 502, NOTION_ERROR_MESSAGES.connection],
    [APIErrorCode.ObjectNotFound, 404, 404, NOTION_ERROR_MESSAGES.notFound],
    [APIErrorCode.ValidationError, 400, 404, NOTION_ERROR_MESSAGES.notFound],
    [APIErrorCode.ConflictError, 409, 409, NOTION_ERROR_MESSAGES.conflict],
    [APIErrorCode.RateLimited, 429, 503, NOTION_ERROR_MESSAGES.rateLimited],
    [APIErrorCode.InvalidRequest, 400, 502, NOTION_ERROR_MESSAGES.failed],
    [APIErrorCode.InternalServerError, 500, 502, NOTION_ERROR_MESSAGES.failed],
    [APIErrorCode.ServiceUnavailable, 503, 502, NOTION_ERROR_MESSAGES.failed],
    [APIErrorCode.GatewayTimeout, 504, 502, NOTION_ERROR_MESSAGES.failed],
  ])("%s(%i) → %i", (code, notionStatus, status, message) => {
    expect(toNotionHttpError(apiResponseError(code, notionStatus))).toEqual({ status, message })
  })
})

describe("toNotionHttpError — 클라이언트 오류", () => {
  it("SDK enum에 없는 코드(bad_gateway 등, UnknownHTTPResponseError 502) → 502", () => {
    const error = new UnknownHTTPResponseError({
      status: 502,
      message: RAW_MESSAGE,
      headers: {},
      rawBodyText: "<html>Bad Gateway</html>",
    })
    expect(toNotionHttpError(error)).toEqual({ status: 502, message: NOTION_ERROR_MESSAGES.failed })
  })

  it("타임아웃(RequestTimeoutError) → 502", () => {
    expect(toNotionHttpError(new RequestTimeoutError())).toEqual({
      status: 502,
      message: NOTION_ERROR_MESSAGES.failed,
    })
  })

  it("경로 문자 오류(InvalidPathParameterError) → 404", () => {
    expect(toNotionHttpError(new InvalidPathParameterError())).toEqual({
      status: 404,
      message: NOTION_ERROR_MESSAGES.notFound,
    })
  })
})

describe("toNotionHttpError — 알 수 없는 값", () => {
  it.each([
    ["문자열", "문자열 오류"],
    ["null", null],
    ["undefined", undefined],
    ["일반 Error", new Error(RAW_MESSAGE)],
    ["code·status를 흉내 낸 객체", { code: APIErrorCode.ObjectNotFound, status: 404 }],
  ])("%s → 502", (_label, value) => {
    expect(toNotionHttpError(value)).toEqual({ status: 502, message: NOTION_ERROR_MESSAGES.failed })
  })
})

describe("toNotionHttpError — 도메인 오류 확장 포인트", () => {
  class SampleConflictError extends HttpMappedError {
    readonly status = 409
    constructor() {
      super("다른 곳에서 수정됨")
    }
  }

  it("HttpMappedError는 자신의 status·message를 그대로 쓰고 로그를 남기지 않는다", () => {
    expect(toNotionHttpError(new SampleConflictError())).toEqual({
      status: 409,
      message: "다른 곳에서 수정됨",
    })
    expect(consoleError).not.toHaveBeenCalled()
  })
})

describe("보안: 반환 메시지·로그에 원문이 없음", () => {
  const cases: [string, unknown][] = [
    ["APIResponseError", apiResponseError(APIErrorCode.ObjectNotFound, 404)],
    ["unauthorized", apiResponseError(APIErrorCode.Unauthorized, 401)],
    [
      "UnknownHTTPResponseError",
      new UnknownHTTPResponseError({ status: 502, message: RAW_MESSAGE, headers: {}, rawBodyText: RAW_MESSAGE }),
    ],
    ["RequestTimeoutError", new RequestTimeoutError(RAW_MESSAGE)],
    ["일반 Error", new Error(RAW_MESSAGE)],
  ]

  it.each(cases)("%s", (_label, error) => {
    const { message } = toNotionHttpError(error)
    expect(message).not.toContain(SECRET_TOKEN)
    expect(message).not.toContain(INTERNAL_ID)
    expect(message).not.toContain(RAW_MESSAGE)

    const logged = JSON.stringify(consoleError.mock.calls)
    expect(logged).not.toContain(SECRET_TOKEN)
    expect(logged).not.toContain(INTERNAL_ID)
  })
})

describe("로그", () => {
  it("코드·상태를 기록한다", () => {
    toNotionHttpError(apiResponseError(APIErrorCode.RateLimited, 429))
    expect(consoleError).toHaveBeenCalledWith("[notion]", "rate_limited", 429)
  })

  it.each([
    [APIErrorCode.Unauthorized, 401],
    [APIErrorCode.RestrictedResource, 403],
  ])("%s는 통합 공유·토큰 점검 안내를 덧붙인다", (code, status) => {
    toNotionHttpError(apiResponseError(code, status))
    expect(consoleError).toHaveBeenCalledWith(
      "[notion]",
      code,
      status,
      expect.stringContaining("NOTION_TOKEN"),
    )
  })

  it("타임아웃은 상태 없이 코드만 기록한다", () => {
    toNotionHttpError(new RequestTimeoutError())
    expect(consoleError).toHaveBeenCalledWith("[notion]", "notionhq_client_request_timeout", undefined)
  })
})

describe("toNotionHttpError — 목록 범위(list)", () => {
  it.each([
    [APIErrorCode.ObjectNotFound, 404],
    [APIErrorCode.ValidationError, 400],
  ])("%s(%i)는 data source 설정 문제로 보고 502 연결 안내", (code, status) => {
    expect(toNotionHttpError(apiResponseError(code, status), "list")).toEqual({
      status: 502,
      message: NOTION_ERROR_MESSAGES.connection,
    })
    expect(consoleError).toHaveBeenCalledWith(
      "[notion]",
      code,
      status,
      expect.stringContaining("NOTION_DATA_SOURCE_ID"),
    )
  })

  it.each([
    [APIErrorCode.RateLimited, 429, 503, NOTION_ERROR_MESSAGES.rateLimited],
    [APIErrorCode.Unauthorized, 401, 502, NOTION_ERROR_MESSAGES.connection],
    [APIErrorCode.InternalServerError, 500, 502, NOTION_ERROR_MESSAGES.failed],
  ])("그 밖의 코드 %s는 기본 범위와 같다", (code, notionStatus, status, message) => {
    expect(toNotionHttpError(apiResponseError(code, notionStatus), "list")).toEqual({ status, message })
  })

  it("기본 범위(item)에서는 object_not_found가 404 그대로다", () => {
    expect(toNotionHttpError(apiResponseError(APIErrorCode.ObjectNotFound, 404))).toEqual({
      status: 404,
      message: NOTION_ERROR_MESSAGES.notFound,
    })
  })
})

describe("notionErrorResponse", () => {
  it("매핑 결과를 JSON 오류 응답으로 만든다", async () => {
    const response = notionErrorResponse(apiResponseError(APIErrorCode.RateLimited, 429))
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ message: NOTION_ERROR_MESSAGES.rateLimited })
  })

  it("scope를 그대로 전달한다", async () => {
    const response = notionErrorResponse(apiResponseError(APIErrorCode.ObjectNotFound, 404), "list")
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ message: NOTION_ERROR_MESSAGES.connection })
  })
})

describe("지급 요청 도메인 오류", () => {
  it.each([
    ["PaymentNotFoundError", new PaymentNotFoundError(), 404, NOTION_ERROR_MESSAGES.notFound],
    ["PaymentConflictError", new PaymentConflictError(), 409, "다른 곳에서 수정됨"],
    ["PaymentTransitionError", new PaymentTransitionError(), 422, "현재 상태에서는 처리할 수 없습니다."],
  ])("%s → %i 고정 문구, 로그 없음", async (name, error, status, message) => {
    expect(error).toBeInstanceOf(HttpMappedError)
    expect(error.name).toBe(name)
    expect(toNotionHttpError(error)).toEqual({ status, message })

    const response = notionErrorResponse(error)
    expect(response.status).toBe(status)
    expect(await response.json()).toEqual({ message })
    expect(consoleError).not.toHaveBeenCalled()
  })
})
