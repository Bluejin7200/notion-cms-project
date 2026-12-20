import { APIErrorCode, APIResponseError, UnknownHTTPResponseError } from "@notionhq/client"
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

const { query, retrieve, update } = vi.hoisted(() => ({
  query: vi.fn(),
  retrieve: vi.fn(),
  update: vi.fn(),
}))

const DATA_SOURCE_ID = "ds-test-0000"

vi.mock("@/lib/notion/client", () => ({
  getNotionClient: () => ({ dataSources: { query }, pages: { retrieve, update } }),
  getDataSourceId: () => DATA_SOURCE_ID,
}))

// 변환 로직은 T044에서 검증했으므로 여기서는 id만 옮기는 대역으로 바꿔 저장소 흐름만 본다
vi.mock("@/lib/notion/payment-mapper", () => ({
  toPaymentRecord: (page: { id: string }) => ({ id: page.id }),
}))

import {
  MAX_RECORDS,
  PAGE_SIZE,
  RECORD_LIMIT_WARNING,
  getPaymentRecord,
  queryAllPaymentRecords,
  updatePaymentPage,
} from "@/lib/notion/payments-repository"

// isFullPage는 object === "page" && "url" 존재로 판별
function fullPage(id: string) {
  return { object: "page", id, url: `https://www.notion.so/${id}`, properties: {} }
}

function partialPage(id: string) {
  return { object: "page", id }
}

function pages(start: number, count: number) {
  return Array.from({ length: count }, (_, i) => fullPage(`p${start + i}`))
}

type QueryResult = {
  results: unknown[]
  has_more: boolean
  next_cursor: string | null
  request_status?: { type: "complete" | "incomplete"; incomplete_reason?: "query_result_limit_reached" }
}

function listResponse(
  results: unknown[],
  nextCursor: string | null,
  requestStatus?: QueryResult["request_status"],
): QueryResult {
  return {
    results,
    has_more: nextCursor !== null,
    next_cursor: nextCursor,
    ...(requestStatus && { request_status: requestStatus }),
  }
}

function apiError(code: APIErrorCode, status: number) {
  return new APIResponseError({
    code,
    status,
    message: "error",
    headers: {},
    rawBodyText: "{}",
    additional_data: undefined,
    request_id: undefined,
  })
}

let consoleWarn: MockInstance<typeof console.warn>

beforeEach(() => {
  query.mockReset()
  retrieve.mockReset()
  consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {})
})

afterEach(() => {
  consoleWarn.mockRestore()
})

describe("queryAllPaymentRecords — 페이지네이션", () => {
  it("100+100+50건을 커서 순서대로 3회 조회해 250건을 반환한다", async () => {
    query
      .mockResolvedValueOnce(listResponse(pages(0, 100), "c1"))
      .mockResolvedValueOnce(listResponse(pages(100, 100), "c2"))
      .mockResolvedValueOnce(listResponse(pages(200, 50), null))

    const records = await queryAllPaymentRecords()

    expect(records).toHaveLength(250)
    expect(records[0]).toEqual({ id: "p0" })
    expect(records[249]).toEqual({ id: "p249" })
    expect(query).toHaveBeenCalledTimes(3)
    expect(query.mock.calls.map(([args]) => args)).toEqual([
      { data_source_id: DATA_SOURCE_ID, page_size: PAGE_SIZE, start_cursor: undefined },
      { data_source_id: DATA_SOURCE_ID, page_size: PAGE_SIZE, start_cursor: "c1" },
      { data_source_id: DATA_SOURCE_ID, page_size: PAGE_SIZE, start_cursor: "c2" },
    ])
    expect(consoleWarn).not.toHaveBeenCalled()
  })

  it("dataSourceId를 넘기면 환경변수 대신 그 값으로 조회한다", async () => {
    query.mockResolvedValueOnce(listResponse(pages(0, 1), null))

    await queryAllPaymentRecords("ds-explicit")

    expect(query).toHaveBeenCalledWith(expect.objectContaining({ data_source_id: "ds-explicit" }))
  })

  it("has_more: false면 1회로 끝난다", async () => {
    query.mockResolvedValueOnce(listResponse(pages(0, 30), null))

    await expect(queryAllPaymentRecords()).resolves.toHaveLength(30)
    expect(query).toHaveBeenCalledTimes(1)
  })

  it("결과 0건 → 빈 배열", async () => {
    query.mockResolvedValueOnce(listResponse([], null))

    await expect(queryAllPaymentRecords()).resolves.toEqual([])
  })

  it("has_more: true여도 next_cursor가 없으면 멈춘다", async () => {
    query.mockResolvedValueOnce({ results: pages(0, 10), has_more: true, next_cursor: null })

    await expect(queryAllPaymentRecords()).resolves.toHaveLength(10)
    expect(query).toHaveBeenCalledTimes(1)
  })

  it("부분 응답(url·properties 없음)과 data source 항목은 제외한다", async () => {
    query.mockResolvedValueOnce(
      listResponse([fullPage("a"), partialPage("b"), { object: "data_source", id: "d" }, fullPage("c")], null),
    )

    await expect(queryAllPaymentRecords()).resolves.toEqual([{ id: "a" }, { id: "c" }])
  })
})

describe("queryAllPaymentRecords — 10,000건 상한", () => {
  it("매번 100건 + has_more가 끝없이 이어지면 10,000건에서 멈추고 경고를 1회 남긴다", async () => {
    let call = 0
    query.mockImplementation(async () => {
      const start = call * PAGE_SIZE
      call += 1
      return listResponse(pages(start, PAGE_SIZE), `c${call}`)
    })

    const records = await queryAllPaymentRecords()

    expect(records).toHaveLength(MAX_RECORDS)
    expect(query).toHaveBeenCalledTimes(MAX_RECORDS / PAGE_SIZE)
    expect(consoleWarn).toHaveBeenCalledTimes(1)
    expect(consoleWarn).toHaveBeenCalledWith(RECORD_LIMIT_WARNING)
  })

  it("Notion이 request_status incomplete로 잘라 보낸 경우 그대로 반환하고 경고한다", async () => {
    query
      .mockResolvedValueOnce(listResponse(pages(0, 100), "c1"))
      .mockResolvedValueOnce(
        listResponse(pages(100, 100), null, { type: "incomplete", incomplete_reason: "query_result_limit_reached" }),
      )

    await expect(queryAllPaymentRecords()).resolves.toHaveLength(200)
    expect(consoleWarn).toHaveBeenCalledTimes(1)
    expect(consoleWarn).toHaveBeenCalledWith(RECORD_LIMIT_WARNING)
  })

  it("request_status complete는 경고하지 않는다", async () => {
    query.mockResolvedValueOnce(listResponse(pages(0, 5), null, { type: "complete" }))

    await queryAllPaymentRecords()
    expect(consoleWarn).not.toHaveBeenCalled()
  })

  it("정확히 10,000건에서 끝나면(has_more: false) 경고하지 않는다", async () => {
    let call = 0
    query.mockImplementation(async () => {
      const start = call * PAGE_SIZE
      call += 1
      const last = call === MAX_RECORDS / PAGE_SIZE
      return listResponse(pages(start, PAGE_SIZE), last ? null : `c${call}`)
    })

    await expect(queryAllPaymentRecords()).resolves.toHaveLength(MAX_RECORDS)
    expect(consoleWarn).not.toHaveBeenCalled()
  })
})

describe("queryAllPaymentRecords — 오류 전파 (재시도는 SDK 담당)", () => {
  it.each([
    ["401 unauthorized", apiError(APIErrorCode.Unauthorized, 401)],
    ["404 object_not_found", apiError(APIErrorCode.ObjectNotFound, 404)],
    ["429 rate_limited (SDK 재시도 소진 후)", apiError(APIErrorCode.RateLimited, 429)],
    ["5xx", new UnknownHTTPResponseError({ status: 502, message: "bad gateway", headers: {}, rawBodyText: "" })],
  ])("%s → 그대로 throw", async (_label, error) => {
    query.mockRejectedValueOnce(error)

    await expect(queryAllPaymentRecords()).rejects.toBe(error)
    expect(query).toHaveBeenCalledTimes(1)
  })

  it("두 번째 페이지에서 실패해도 부분 결과 없이 throw", async () => {
    const error = apiError(APIErrorCode.RateLimited, 429)
    query.mockResolvedValueOnce(listResponse(pages(0, 100), "c1")).mockRejectedValueOnce(error)

    await expect(queryAllPaymentRecords()).rejects.toBe(error)
  })
})

describe("getPaymentRecord", () => {
  it("존재하면 레코드를 반환한다", async () => {
    retrieve.mockResolvedValueOnce(fullPage("p1"))

    await expect(getPaymentRecord("p1")).resolves.toEqual({ id: "p1" })
    expect(retrieve).toHaveBeenCalledWith({ page_id: "p1" })
  })

  it("object_not_found → null", async () => {
    retrieve.mockRejectedValueOnce(apiError(APIErrorCode.ObjectNotFound, 404))

    await expect(getPaymentRecord("missing")).resolves.toBeNull()
  })

  it("휴지통 페이지(in_trash: true) → null (내역서·상세의 없는 건 처리)", async () => {
    retrieve.mockResolvedValueOnce({ ...fullPage("p1"), in_trash: true })

    await expect(getPaymentRecord("p1")).resolves.toBeNull()
  })

  it("부분 응답 → null", async () => {
    retrieve.mockResolvedValueOnce(partialPage("p1"))

    await expect(getPaymentRecord("p1")).resolves.toBeNull()
  })

  it.each([
    ["403 restricted_resource", apiError(APIErrorCode.RestrictedResource, 403)],
    ["400 validation_error", apiError(APIErrorCode.ValidationError, 400)],
    ["일반 Error", new Error("network")],
  ])("%s → throw", async (_label, error) => {
    retrieve.mockRejectedValueOnce(error)

    await expect(getPaymentRecord("p1")).rejects.toBe(error)
  })
})

describe("updatePaymentPage", () => {
  const properties = { 상태: { status: { name: "승인" } } }

  it("pages.update를 1회 호출하고 갱신된 레코드를 반환한다", async () => {
    update.mockResolvedValueOnce(fullPage("p1"))

    await expect(updatePaymentPage("p1", properties)).resolves.toEqual({ id: "p1" })
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith({ page_id: "p1", properties })
    expect(retrieve).not.toHaveBeenCalled()
  })

  it("부분 응답이면 한 번 더 조회한다", async () => {
    update.mockResolvedValueOnce(partialPage("p1"))
    retrieve.mockResolvedValueOnce(fullPage("p1"))

    await expect(updatePaymentPage("p1", properties)).resolves.toEqual({ id: "p1" })
    expect(retrieve).toHaveBeenCalledWith({ page_id: "p1" })
  })

  it("부분 응답 후 재조회에서 사라졌으면 null", async () => {
    update.mockResolvedValueOnce(partialPage("p1"))
    retrieve.mockRejectedValueOnce(apiError(APIErrorCode.ObjectNotFound, 404))

    await expect(updatePaymentPage("p1", properties)).resolves.toBeNull()
  })

  it.each([
    ["429 rate_limited", apiError(APIErrorCode.RateLimited, 429)],
    ["409 conflict_error", apiError(APIErrorCode.ConflictError, 409)],
    ["400 validation_error (없는 상태 옵션)", apiError(APIErrorCode.ValidationError, 400)],
  ])("%s → 그대로 전파", async (_label, error) => {
    update.mockRejectedValueOnce(error)

    await expect(updatePaymentPage("p1", properties)).rejects.toBe(error)
  })
})
