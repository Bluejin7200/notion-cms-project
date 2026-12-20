import { keepPreviousData, QueryClient, QueryObserver } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ApiRequestError } from "@/lib/api/client"
import {
  downloadPaymentsCsv,
  fetchPaymentDetail,
  getExportErrorMessage,
  parseDispositionFileName,
  PAYMENTS_CSV_FALLBACK_FILE_NAME,
  toPaymentsExportSearchParams,
  fetchPayments,
  getStatusUpdateErrorMessage,
  normalizePaymentsParams,
  paymentDetailQueryOptions,
  paymentsKeys,
  paymentsQueryOptions,
  fetchPaymentsSummary,
  paymentsSummaryQueryOptions,
  refreshPayments,
  STATUS_UPDATE_ERROR_MESSAGES,
  STATUS_UPDATE_SUCCESS_MESSAGES,
  toPaymentsSearchParams,
  updatePaymentStatus,
} from "@/lib/api/payments"
import { PAYMENT_ACTIONS } from "@/lib/payments/transitions"
import {
  paymentsQuerySchema,
  PAYMENTS_QUERY_MAX_LENGTH,
  type PaymentsFilter,
  type PaymentsQuery,
} from "@/lib/validations/payments-query"

const fetchMock = vi.fn<typeof fetch>()

// JSON 응답 스텁
function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

// 마지막 fetch 호출의 URL
function calledUrl() {
  return String(fetchMock.mock.calls.at(-1)?.[0])
}

const BASE: PaymentsQuery = { q: "", overdue: false, upcoming: false, page: 1, pageSize: 10 }

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("toPaymentsSearchParams", () => {
  it.each<[string, PaymentsQuery, string]>([
    ["기본값만", BASE, "page=1&pageSize=10"],
    ["완료 기준 예시", { ...BASE, overdue: true, page: 2 }, "page=2&pageSize=10&overdue=true"],
    ["q 한글·공백 인코딩", { ...BASE, q: "한빛 출판" }, "page=1&pageSize=10&q=%ED%95%9C%EB%B9%9B+%EC%B6%9C%ED%8C%90"],
    ["q 특수문자 인코딩", { ...BASE, q: "a&b=c" }, "page=1&pageSize=10&q=a%26b%3Dc"],
    ["status 포함", { ...BASE, status: "approved" }, "page=1&pageSize=10&status=approved"],
    ["overdue false는 생략", { ...BASE, overdue: false }, "page=1&pageSize=10"],
    ["category 한글 인코딩", { ...BASE, category: "경비" }, "page=1&pageSize=10&category=%EA%B2%BD%EB%B9%84"],
    ["category undefined는 생략", { ...BASE, category: undefined }, "page=1&pageSize=10"],
    ["upcoming true (F019)", { ...BASE, upcoming: true }, "page=1&pageSize=10&upcoming=true"],
    [
      "upcoming은 category 뒤 (기존 키 순서 유지)",
      { ...BASE, overdue: true, upcoming: true, category: "경비" },
      "page=1&pageSize=10&overdue=true&category=%EA%B2%BD%EB%B9%84&upcoming=true",
    ],
    [
      "전체 조합",
      { ...BASE, q: "acme", status: "requested", overdue: true, page: 3, pageSize: 20 },
      "page=3&pageSize=20&q=acme&status=requested&overdue=true",
    ],
    [
      "전체 조합 + category (기존 키 순서·값 유지, category는 끝)",
      { ...BASE, q: "acme", status: "requested", overdue: true, category: "용역비", page: 3, pageSize: 20 },
      "page=3&pageSize=20&q=acme&status=requested&overdue=true&category=%EC%9A%A9%EC%97%AD%EB%B9%84",
    ],
  ])("%s", (_, query, expected) => {
    expect(toPaymentsSearchParams(query)).toBe(expected)
  })

  it("결과를 URLSearchParams로 다시 읽으면 overdue=false가 없다", () => {
    const params = new URLSearchParams(toPaymentsSearchParams(BASE))

    expect(params.has("overdue")).toBe(false)
    expect(params.has("q")).toBe(false)
    expect(params.has("status")).toBe(false)
    expect(params.has("category")).toBe(false)
  })
})

describe("normalizePaymentsParams", () => {
  it("q·page만 보정하고 다른 조건(upcoming 등)은 다루지 않는다", () => {
    expect(Object.keys(normalizePaymentsParams({ q: "a", page: 1 })).sort()).toEqual(["page", "q"])
  })

  it("범위 안의 값은 그대로 둔다", () => {
    expect(normalizePaymentsParams({ q: "acme", page: 3 })).toEqual({ q: "acme", page: 3 })
  })

  it.each([0, -1, -100, 1.5, Number.NaN, Number.POSITIVE_INFINITY])("page %s → 1", (page) => {
    expect(normalizePaymentsParams({ q: "", page }).page).toBe(1)
  })

  it("q가 최대 길이를 넘으면 최대 길이까지 자른다", () => {
    const long = "가".repeat(PAYMENTS_QUERY_MAX_LENGTH + 20)
    const { q } = normalizePaymentsParams({ q: long, page: 1 })

    expect(q).toHaveLength(PAYMENTS_QUERY_MAX_LENGTH)
    expect(long.startsWith(q)).toBe(true)
  })

  it("보정한 값은 API 조회 조건 스키마를 통과한다 (400 화면에 갇히지 않음)", () => {
    const normalized = normalizePaymentsParams({ q: ` ${"a".repeat(150)} `, page: -3 })
    const parsed = paymentsQuerySchema.safeParse({
      q: normalized.q,
      page: String(normalized.page),
    })

    expect(parsed.success).toBe(true)
  })
})

describe("paymentsKeys", () => {
  it("all은 ['payments']", () => {
    expect(paymentsKeys.all).toEqual(["payments"])
  })

  it.each([
    ["list", paymentsKeys.list(BASE), ["payments", "list", BASE]],
    ["detail", paymentsKeys.detail("abc"), ["payments", "detail", "abc"]],
    ["lists", paymentsKeys.lists, ["payments", "list"]],
    ["summary", paymentsKeys.summary, ["payments", "summary"]],
  ])("%s 키는 paymentsKeys.all 접두를 가진다", (_, key, expected) => {
    expect(key).toEqual(expected)
    expect(key.slice(0, paymentsKeys.all.length)).toEqual(paymentsKeys.all)
  })

  it("조건이 다르면 list 키도 다르다", () => {
    expect(paymentsKeys.list(BASE)).not.toEqual(paymentsKeys.list({ ...BASE, page: 2 }))
  })

  it("분류만 다른 조건도 list 키가 다르다", () => {
    const expense = paymentsKeys.list({ ...BASE, category: "경비" })

    expect(expense).not.toEqual(paymentsKeys.list(BASE))
    expect(expense).not.toEqual(paymentsKeys.list({ ...BASE, category: "기타" }))
    expect(expense).toEqual(paymentsKeys.list({ ...BASE, category: "경비" }))
  })

  it("7일 내 조건이 다르면 목록 키가 다르다 (F019)", () => {
    const upcoming = paymentsKeys.list({ ...BASE, upcoming: true })
    expect(upcoming).not.toEqual(paymentsKeys.list(BASE))
    expect(upcoming).not.toEqual(paymentsKeys.list({ ...BASE, overdue: true }))
    expect(upcoming).toEqual(paymentsKeys.list({ ...BASE, upcoming: true }))
  })
})

describe("fetchPayments", () => {
  it("직렬화한 조건으로 /api/payments를 호출하고 본문을 반환한다", async () => {
    const body = { items: [], total: 0, page: 2, pageSize: 10 }
    fetchMock.mockResolvedValue(jsonResponse(body))

    await expect(fetchPayments({ ...BASE, overdue: true, page: 2 })).resolves.toEqual(body)
    expect(calledUrl()).toBe("/api/payments?page=2&pageSize=10&overdue=true")
  })

  it("400 응답은 서버 메시지와 상태를 담은 ApiRequestError", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "페이지는 1 이상이어야 합니다." }, 400))

    const error = await fetchPayments(BASE).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiRequestError)
    expect(error).toMatchObject({ status: 400, message: "페이지는 1 이상이어야 합니다." })
  })
})

describe("paymentsQueryOptions", () => {
  it("list 키·keepPreviousData를 쓰고 queryFn이 목록을 조회한다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: [], total: 0, page: 1, pageSize: 10 }))
    const options = paymentsQueryOptions(BASE)

    expect(options.queryKey).toEqual(["payments", "list", BASE])
    expect(options.placeholderData).toBe(keepPreviousData)

    await new QueryClient().fetchQuery(options)
    expect(calledUrl()).toBe("/api/payments?page=1&pageSize=10")
  })
})

describe("fetchPaymentDetail", () => {
  it("ID를 경로에 넣어 상세를 호출한다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "abc" }))

    await expect(fetchPaymentDetail("abc")).resolves.toEqual({ id: "abc" })
    expect(calledUrl()).toBe("/api/payments/abc")
  })

  it("특수문자 ID는 인코딩해 다른 경로로 새지 않는다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}))

    await fetchPaymentDetail("a/b?c=1#d 한")

    expect(calledUrl()).toBe("/api/payments/a%2Fb%3Fc%3D1%23d%20%ED%95%9C")
  })

  it("404 응답은 status 404인 ApiRequestError", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "지급 요청을 찾을 수 없습니다." }, 404))

    const error = await fetchPaymentDetail("missing").catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiRequestError)
    expect(error).toMatchObject({ status: 404, message: "지급 요청을 찾을 수 없습니다." })
  })
})

describe("paymentDetailQueryOptions", () => {
  it("detail 키를 쓰고 queryFn이 상세를 조회한다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "abc" }))
    const options = paymentDetailQueryOptions("abc")

    expect(options.queryKey).toEqual(["payments", "detail", "abc"])
    // 상세는 항상 최신 조회: 앱 기본 staleTime(60초)을 덮어씀
    expect(options.staleTime).toBe(0)

    await expect(new QueryClient().fetchQuery(options)).resolves.toEqual({ id: "abc" })
    expect(calledUrl()).toBe("/api/payments/abc")
  })
})

describe("요약 조회", () => {
  it("fetchPaymentsSummary는 /api/payments/summary를 호출한다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ unknownCount: 0 }))

    await expect(fetchPaymentsSummary()).resolves.toEqual({ unknownCount: 0 })
    expect(calledUrl()).toBe("/api/payments/summary")
  })

  it("쿼리 키는 [\"payments\", \"summary\"]이고 전체 무효화 대상에 포함된다", async () => {
    const options = paymentsSummaryQueryOptions()
    expect(options.queryKey).toEqual(["payments", "summary"])

    const queryClient = new QueryClient()
    queryClient.setQueryData(options.queryKey, {
      counts: { requested: 0, approved: 0, paid: 0, rejected: 0 },
      unknownCount: 0,
      thisWeekAmount: 0,
      thisMonthAmount: 0,
      overdue: { count: 0, amount: 0 },
      preview: { overdue: { items: [], total: 0 }, upcoming: { items: [], total: 0 } },
      fetchedAt: "2026-12-21T00:00:00.000Z",
    })
    await queryClient.invalidateQueries({ queryKey: paymentsKeys.all, refetchType: "none" })

    expect(queryClient.getQueryState(options.queryKey)?.isInvalidated).toBe(true)
  })
})

describe("refreshPayments", () => {
  it("POST /api/payments/refresh로 서버 캐시를 비운 뒤 ['payments'] 쿼리를 무효화한다", async () => {
    const order: string[] = []
    fetchMock.mockImplementation(async () => {
      order.push("post")
      return jsonResponse({ ok: true })
    })
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockImplementation(async () => {
      order.push("invalidate")
    })

    await refreshPayments(queryClient)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(calledUrl()).toBe("/api/payments/refresh")
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("POST")
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["payments"] }, { throwOnError: true })
    expect(order).toEqual(["post", "invalidate"])
  })

  it("목록·상세·요약 쿼리는 무효화하고 다른 접두 쿼리는 그대로 둔다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))
    const queryClient = new QueryClient()
    queryClient.setQueryData(paymentsKeys.list(BASE), { items: [] })
    queryClient.setQueryData(paymentsKeys.detail("abc"), { id: "abc" })
    queryClient.setQueryData(paymentsKeys.summary, {})
    queryClient.setQueryData(["preferences", {}], {})

    await refreshPayments(queryClient)

    const isInvalidated = (key: readonly unknown[]) =>
      queryClient.getQueryState(key)?.isInvalidated
    expect(isInvalidated(paymentsKeys.list(BASE))).toBe(true)
    expect(isInvalidated(paymentsKeys.detail("abc"))).toBe(true)
    expect(isInvalidated(paymentsKeys.summary)).toBe(true)
    expect(isInvalidated(["preferences", {}])).toBe(false)
  })

  it("화면에 떠 있는 쿼리의 재조회가 실패하면 오류를 던진다 (성공 토스트 방지)", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const refetchError = new Error("refetch failed")
    const observer = new QueryObserver(queryClient, {
      queryKey: paymentsKeys.list(BASE),
      queryFn: () => Promise.reject(refetchError),
    })
    const unsubscribe = observer.subscribe(() => {})

    await expect(refreshPayments(queryClient)).rejects.toBe(refetchError)
    unsubscribe()
  })

  it.each([
    [401, "로그인이 필요합니다."],
    [500, "새로고침하지 못했습니다. 잠시 후 다시 시도해주세요."],
  ])("POST가 %i이면 무효화하지 않고 상태·메시지를 담은 오류를 던진다", async (status, message) => {
    fetchMock.mockResolvedValue(jsonResponse({ message }, status))
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")

    await expect(refreshPayments(queryClient)).rejects.toMatchObject({ status, message })
    expect(invalidate).not.toHaveBeenCalled()
  })
})

describe("updatePaymentStatus", () => {
  const LAST_EDITED = "2026-12-13T13:59:00.000Z"

  it("POST /api/payments/<id>/status로 JSON 본문을 보내고 갱신된 상세를 돌려준다", async () => {
    const detail = { id: "abc", status: "approved" }
    fetchMock.mockResolvedValue(jsonResponse(detail))

    const result = await updatePaymentStatus("abc", { action: "approve", lastEditedTime: LAST_EDITED })

    expect(result).toEqual(detail)
    expect(calledUrl()).toBe("/api/payments/abc/status")
    const init = fetchMock.mock.calls[0]?.[1]
    expect(init?.method).toBe("POST")
    expect(JSON.parse(String(init?.body))).toEqual({ action: "approve", lastEditedTime: LAST_EDITED })
  })

  it("반려 사유를 본문에 담는다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}))

    await updatePaymentStatus("abc", { action: "reject", reason: "증빙 누락", lastEditedTime: LAST_EDITED })

    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      action: "reject",
      reason: "증빙 누락",
      lastEditedTime: LAST_EDITED,
    })
  })

  it("ID의 특수문자를 인코딩해 경로를 벗어나지 않게 한다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}))

    await updatePaymentStatus("a/b?c", { action: "pay", lastEditedTime: LAST_EDITED })

    expect(calledUrl()).toBe("/api/payments/a%2Fb%3Fc/status")
  })

  it("실패하면 상태 코드와 서버 메시지를 담은 ApiRequestError", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "다른 곳에서 수정됨" }, 409))

    await expect(
      updatePaymentStatus("abc", { action: "approve", lastEditedTime: LAST_EDITED }),
    ).rejects.toMatchObject({ name: "ApiRequestError", status: 409, message: "다른 곳에서 수정됨" })
  })
})

describe("STATUS_UPDATE_SUCCESS_MESSAGES", () => {
  it("모든 처리 동작에 성공 문구가 있다", () => {
    for (const action of PAYMENT_ACTIONS) {
      expect(STATUS_UPDATE_SUCCESS_MESSAGES[action]).toMatch(/\S/)
    }
  })
})

describe("getStatusUpdateErrorMessage", () => {
  it.each<[string, unknown, string]>([
    ["409 수정 충돌", new ApiRequestError("다른 곳에서 수정됨", 409), STATUS_UPDATE_ERROR_MESSAGES.conflict],
    ["422 전이 불가", new ApiRequestError("현재 상태에서는 처리할 수 없습니다.", 422), STATUS_UPDATE_ERROR_MESSAGES.transition],
    ["404 없음", new ApiRequestError("지급 요청을 찾을 수 없습니다.", 404), STATUS_UPDATE_ERROR_MESSAGES.notFound],
    ["401 세션 만료", new ApiRequestError("로그인이 필요합니다.", 401), STATUS_UPDATE_ERROR_MESSAGES.unauthorized],
    ["503 서버 메시지", new ApiRequestError("요청이 많아 잠시 후 다시 시도해 주세요.", 503), "요청이 많아 잠시 후 다시 시도해 주세요."],
    ["502 서버 메시지", new ApiRequestError("Notion 연결을 확인해 주세요.", 502), "Notion 연결을 확인해 주세요."],
    ["500 서버 메시지", new ApiRequestError("요청을 처리하지 못했습니다.", 500), "요청을 처리하지 못했습니다."],
    ["메시지 없는 HTTP 오류", new ApiRequestError("", 500), STATUS_UPDATE_ERROR_MESSAGES.fallback],
    ["네트워크 오류(TypeError)", new TypeError("Failed to fetch"), STATUS_UPDATE_ERROR_MESSAGES.fallback],
    ["null", null, STATUS_UPDATE_ERROR_MESSAGES.fallback],
    ["문자열", "oops", STATUS_UPDATE_ERROR_MESSAGES.fallback],
  ])("%s → 기대 문구, 항상 재조회", (_, error, message) => {
    expect(getStatusUpdateErrorMessage(error)).toEqual({ message, refetch: true })
  })

  it("409 문구는 '다른 곳에서 수정'을 포함한다 (완료 기준)", () => {
    expect(getStatusUpdateErrorMessage(new ApiRequestError("x", 409)).message).toContain("다른 곳에서 수정")
  })
})

describe("상태 변경 성공 후 무효화 범위", () => {
  it("목록·요약만 무효화되고 상세는 그대로", async () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(paymentsKeys.list(BASE), { items: [] })
    queryClient.setQueryData(paymentsKeys.list({ ...BASE, page: 2 }), { items: [] })
    queryClient.setQueryData(paymentsKeys.detail("abc"), { id: "abc" })
    queryClient.setQueryData(paymentsKeys.summary, {})

    // 훅(useUpdatePaymentStatus) onSuccess와 같은 키로 무효화
    await queryClient.invalidateQueries({ queryKey: paymentsKeys.lists })
    await queryClient.invalidateQueries({ queryKey: paymentsKeys.summary })

    const isInvalidated = (key: readonly unknown[]) => queryClient.getQueryState(key)?.isInvalidated
    expect(isInvalidated(paymentsKeys.list(BASE))).toBe(true)
    expect(isInvalidated(paymentsKeys.list({ ...BASE, page: 2 }))).toBe(true)
    expect(isInvalidated(paymentsKeys.summary)).toBe(true)
    expect(isInvalidated(paymentsKeys.detail("abc"))).toBe(false)
  })
})

describe("toPaymentsExportSearchParams", () => {
  const FILTER: PaymentsFilter = { q: "", overdue: false, upcoming: false }

  it.each<[string, PaymentsFilter, string]>([
    ["조건 없음은 빈 문자열", FILTER, ""],
    ["q 한글 인코딩", { ...FILTER, q: "한빛 출판" }, "q=%ED%95%9C%EB%B9%9B+%EC%B6%9C%ED%8C%90"],
    ["status", { ...FILTER, status: "approved" }, "status=approved"],
    ["overdue true만 포함", { ...FILTER, overdue: true }, "overdue=true"],
    ["upcoming true만 포함 (F019)", { ...FILTER, upcoming: true }, "upcoming=true"],
    ["upcoming false는 생략", { ...FILTER, upcoming: false }, ""],
    ["category 한글 인코딩", { ...FILTER, category: "용역비" }, "category=%EC%9A%A9%EC%97%AD%EB%B9%84"],
    [
      "전체 조합 (목록과 같은 키 순서)",
      { q: "acme", status: "requested", overdue: true, upcoming: false, category: "경비" },
      "q=acme&status=requested&overdue=true&category=%EA%B2%BD%EB%B9%84",
    ],
  ])("%s", (_, filter, expected) => {
    expect(toPaymentsExportSearchParams(filter)).toBe(expected)
  })

  it("page·pageSize가 섞여 들어와도 싣지 않는다", () => {
    const query: PaymentsQuery = { ...BASE, page: 3, pageSize: 20 }
    const params = new URLSearchParams(toPaymentsExportSearchParams(query))

    expect(params.has("page")).toBe(false)
    expect(params.has("pageSize")).toBe(false)
  })
})

describe("parseDispositionFileName", () => {
  const KOREAN = "지급요청_20261221.csv"
  const ENCODED = encodeURIComponent(KOREAN)

  it.each<[string, string | null, string | null]>([
    ["filename*만", `attachment; filename*=UTF-8''${ENCODED}`, KOREAN],
    ["filename만", 'attachment; filename="payments-20261221.csv"', "payments-20261221.csv"],
    ["둘 다면 filename* 우선", `attachment; filename="payments.csv"; filename*=UTF-8''${ENCODED}`, KOREAN],
    ["대소문자 무시", `attachment; FILENAME*=utf-8''${ENCODED}`, KOREAN],
    ["깨진 인코딩이면 filename으로 대체", `attachment; filename="payments.csv"; filename*=UTF-8''%E0%A4%A`, "payments.csv"],
    ["깨진 인코딩만 있으면 null", "attachment; filename*=UTF-8''%E0%A4%A", null],
    ["헤더 없음 null", null, null],
    ["파일명 없는 헤더 null", "attachment", null],
    ["빈 filename null", 'attachment; filename=""', null],
  ])("%s", (_, header, expected) => {
    expect(parseDispositionFileName(header)).toBe(expected)
  })
})

describe("downloadPaymentsCsv", () => {
  it("현재 조건으로 export를 호출하고 Blob·파일명을 돌려준다", async () => {
    fetchMock.mockResolvedValue(
      new Response("\uFEFF제목\r\n", {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="payments-20261221.csv"; filename*=UTF-8''${encodeURIComponent("지급요청_20261221.csv")}`,
        },
      }),
    )

    const { blob, fileName } = await downloadPaymentsCsv({ q: "", overdue: true, upcoming: false, status: "approved" })

    expect(calledUrl()).toBe("/api/payments/export?status=approved&overdue=true")
    expect(fileName).toBe("지급요청_20261221.csv")
    expect(blob.type).toContain("text/csv")
    expect(blob.size).toBeGreaterThan(0)
  })

  it("조건이 없으면 쿼리스트링 없이 호출한다", async () => {
    fetchMock.mockResolvedValue(new Response("x", { status: 200 }))

    const { fileName } = await downloadPaymentsCsv({ q: "", overdue: false, upcoming: false })

    expect(calledUrl()).toBe("/api/payments/export")
    expect(fileName).toBe(PAYMENTS_CSV_FALLBACK_FILE_NAME)
  })

  it("401이면 ApiRequestError(status 401)를 던진다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "로그인이 필요합니다." }, 401))

    const error = await downloadPaymentsCsv({ q: "", overdue: false, upcoming: false }).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiRequestError)
    expect(error).toMatchObject({ status: 401, message: "로그인이 필요합니다." })
  })

  it("JSON이 아닌 오류 본문이면 기본 문구", async () => {
    fetchMock.mockResolvedValue(new Response("Bad Gateway", { status: 502 }))

    await expect(downloadPaymentsCsv({ q: "", overdue: false, upcoming: false })).rejects.toMatchObject({
      status: 502,
      message: "CSV 파일을 내려받지 못했습니다.",
    })
  })
})

describe("getExportErrorMessage", () => {
  it.each<[string, unknown, string]>([
    ["401은 로그인 만료 안내", new ApiRequestError("로그인이 필요합니다.", 401), "로그인이 만료되었습니다. 다시 로그인해 주세요."],
    ["503은 서버 메시지", new ApiRequestError("요청이 많아 잠시 후 다시 시도해 주세요.", 503), "요청이 많아 잠시 후 다시 시도해 주세요."],
    ["네트워크 오류는 기본 문구", new TypeError("Failed to fetch"), "CSV 파일을 내려받지 못했습니다. 잠시 후 다시 시도해 주세요."],
  ])("%s", (_, error, expected) => {
    expect(getExportErrorMessage(error)).toBe(expected)
  })
})
