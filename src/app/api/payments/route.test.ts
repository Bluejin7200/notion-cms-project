import { APIErrorCode, APIResponseError } from "@notionhq/client"
import { NextRequest } from "next/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/payments/route"
import { getSession } from "@/lib/auth/get-session"
import { listPaymentsSnapshot } from "@/lib/payments/data"
import type { PaymentRecord, PaymentsResponse, WithFetchedAt } from "@/lib/payments/types"

// server-only는 react-server 조건이 없는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/get-session", () => ({ getSession: vi.fn() }))
vi.mock("@/lib/payments/data", () => ({ listPaymentsSnapshot: vi.fn() }))

const getSessionMock = vi.mocked(getSession)
const listPaymentsSnapshotMock = vi.mocked(listPaymentsSnapshot)

// 캐시에 저장된 시각 (Notion 조회 완료 시각)
const FETCHED_AT = "2026-11-15T00:59:30.000Z"

/** 레코드 목록을 캐시 스냅샷 형태로 */
function snapshot(records: PaymentRecord[]) {
  return { records, fetchedAt: FETCHED_AT }
}

// 고정 시각: KST 2026-11-15 10:00 (UTC 01:00)
const NOW = new Date("2026-11-15T01:00:00.000Z")

function record(index: number, overrides: Partial<PaymentRecord>): PaymentRecord {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    title: `지급 요청 ${index}`,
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

// 연체 요청 1·연체 승인 1·미래 승인 1·지급완료 1·연체 날짜 반려 1·Acme 수령처 2 + 페이지 확인용 요청 10
const FIXTURES: PaymentRecord[] = [
  record(1, { status: "requested", dueDate: "2026-11-10", payee: "Acme Studio" }),
  record(2, { status: "approved", dueDate: "2026-11-14" }),
  record(3, { status: "approved", dueDate: "2026-11-30", payee: "ACME Partners" }),
  record(4, { status: "paid", dueDate: "2026-11-01" }),
  record(5, { status: "rejected", dueDate: "2026-11-05", rejectReason: "중복" }),
  ...Array.from({ length: 10 }, (_, i) => record(10 + i, { dueDate: "2026-12-01" })),
]

function get(query = "") {
  return GET(new NextRequest(`http://localhost/api/payments${query}`))
}

async function getJson(query = "") {
  const response = await get(query)
  return { status: response.status, body: (await response.json()) as WithFetchedAt<PaymentsResponse> }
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
  listPaymentsSnapshotMock.mockResolvedValue(snapshot(FIXTURES))
})

describe("GET /api/payments 인증", () => {
  it("세션이 없으면 401이고 데이터 함수를 호출하지 않는다", async () => {
    getSessionMock.mockResolvedValue(null)

    const response = await get()

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ message: "로그인이 필요합니다." })
    expect(listPaymentsSnapshotMock).not.toHaveBeenCalled()
  })
})

describe("GET /api/payments 입력 검증", () => {
  it.each([
    ["?status=foo", "올바르지 않은 지급 요청 상태입니다."],
    ["?status=unknown", "올바르지 않은 지급 요청 상태입니다."],
    ["?page=0", "페이지는 1 이상이어야 합니다."],
    ["?page=abc", "페이지는 숫자여야 합니다."],
    ["?pageSize=100", "페이지 크기는 50 이하여야 합니다."],
    ["?overdue=yes", "연체만 조건은 true만 허용합니다."],
    ["?overdue=false", "연체만 조건은 true만 허용합니다."],
    [`?q=${"가".repeat(101)}`, "검색어는 100자 이하여야 합니다."],
  ])("%s → 400 + 한국어 메시지", async (query, message) => {
    const response = await get(query)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ message })
    expect(listPaymentsSnapshotMock).not.toHaveBeenCalled()
  })
})

describe("GET /api/payments 정상 조회", () => {
  it("기본값 page=1·pageSize=10으로 { items, total, totalAmount, page, pageSize, fetchedAt }을 반환한다", async () => {
    const { status, body } = await getJson()

    expect(status).toBe(200)
    expect(Object.keys(body).sort()).toEqual(["fetchedAt", "items", "page", "pageSize", "total", "totalAmount"])
    expect(body.fetchedAt).toBe(FETCHED_AT)
    expect(body.totalAmount).toBe(FIXTURES.length * 100_000)
    expect(body).toMatchObject({ total: FIXTURES.length, page: 1, pageSize: 10 })
    expect(body.items).toHaveLength(10)
  })

  it("page=2면 나머지 건을 반환한다", async () => {
    const { body } = await getJson("?page=2")

    expect(body.items).toHaveLength(FIXTURES.length - 10)
    expect(body.page).toBe(2)
  })

  it("status=approved면 승인 건만 반환한다", async () => {
    const { body } = await getJson("?status=approved")

    expect(body.total).toBe(2)
    expect(body.items.every((item) => item.status === "approved")).toBe(true)
  })

  it("overdue=true면 KST 오늘 기준 연체 건(요청·승인)만 반환한다", async () => {
    const { body } = await getJson("?overdue=true")

    expect(body.items.map((item) => item.title)).toEqual(["지급 요청 1", "지급 요청 2"])
    expect(body.items.every((item) => item.isOverdue)).toBe(true)
  })

  it("q=acme면 대소문자를 무시하고 수령처가 일치하는 건을 반환한다", async () => {
    const { body } = await getJson("?q=acme")

    expect(body.items.map((item) => item.payee).sort()).toEqual(["ACME Partners", "Acme Studio"])
  })

  it("조건을 함께 쓰면 모두 만족하는 건만 반환한다", async () => {
    const { body } = await getJson("?q=acme&status=approved&overdue=true")

    expect(body.total).toBe(0)
    expect(body.items).toEqual([])
  })

  it("보안: items에 계좌·증빙·메모·반려 사유가 없다", async () => {
    const { body } = await getJson("?pageSize=50")

    expect(body.items).toHaveLength(FIXTURES.length)
    for (const item of body.items) {
      expect(item).not.toHaveProperty("account")
      expect(item).not.toHaveProperty("evidenceUrl")
      expect(item).not.toHaveProperty("memo")
      expect(item).not.toHaveProperty("rejectReason")
      expect(item).not.toHaveProperty("notionUrl")
    }
  })
})

describe("GET /api/payments Notion 오류", () => {
  it.each([
    ["429 rate_limited", notionError(APIErrorCode.RateLimited, 429), 503, "요청이 많아 잠시 후 다시 시도해 주세요."],
    ["401 unauthorized", notionError(APIErrorCode.Unauthorized, 401), 502, "Notion 연결을 확인해 주세요."],
    ["403 restricted_resource", notionError(APIErrorCode.RestrictedResource, 403), 502, "Notion 연결을 확인해 주세요."],
    ["404 object_not_found (data source 없음·미공유)", notionError(APIErrorCode.ObjectNotFound, 404), 502, "Notion 연결을 확인해 주세요."],
    ["400 validation_error (data source ID 형식 오류)", notionError(APIErrorCode.ValidationError, 400), 502, "Notion 연결을 확인해 주세요."],
    ["500", notionError(APIErrorCode.InternalServerError, 500), 502, "Notion 조회에 실패했습니다."],
    ["일반 Error", new Error(RAW_MESSAGE), 502, "Notion 조회에 실패했습니다."],
  ])("%s → %i", async (_label, error, status, message) => {
    listPaymentsSnapshotMock.mockRejectedValue(error)

    const response = await get()
    const text = await response.text()

    expect(response.status).toBe(status)
    expect(JSON.parse(text)).toEqual({ message })
    expect(text).not.toContain("ntn_secret_value_123")
    expect(text).not.toContain("1f2e3d4c-0000-4000-8000-000000000000")
  })
})

describe("GET /api/payments 분류·합계 (F017)", () => {
  it("category를 전달하면 해당 분류 건만, total·totalAmount가 필터 결과 전체 기준", async () => {
    listPaymentsSnapshotMock.mockResolvedValue(
      snapshot([
        ...FIXTURES,
        record(90, { category: "경비", amount: 30_000, dueDate: "2026-12-02" }),
        record(91, { category: "경비", amount: null, dueDate: "2026-12-03" }),
      ]),
    )

    const { status, body } = await getJson(`?category=${encodeURIComponent("경비")}`)

    expect(status).toBe(200)
    expect(body.items.map((item) => item.category)).toEqual(["경비", "경비"])
    expect(body).toMatchObject({ total: 2, totalAmount: 30_000 })
  })

  it("잘못된 분류는 400 \"올바르지 않은 분류입니다.\"", async () => {
    const { status, body } = await getJson(`?category=${encodeURIComponent("없음")}`)

    expect(status).toBe(400)
    expect(body).toEqual({ message: "올바르지 않은 분류입니다." })
  })
})
