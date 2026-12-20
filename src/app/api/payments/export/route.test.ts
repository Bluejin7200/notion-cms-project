import { APIErrorCode, APIResponseError } from "@notionhq/client"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/payments/export/route"
import { getSession } from "@/lib/auth/get-session"
import { listPaymentRecords } from "@/lib/payments/data"
import type { PaymentListRecord } from "@/lib/payments/types"

// server-only는 react-server 조건이 없는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/get-session", () => ({ getSession: vi.fn() }))
vi.mock("@/lib/payments/data", () => ({ listPaymentRecords: vi.fn() }))

const getSessionMock = vi.mocked(getSession)
const listPaymentRecordsMock = vi.mocked(listPaymentRecords)

// 고정 시각: KST 2026-11-15 10:00 (UTC 01:00)
const NOW = new Date("2026-11-15T01:00:00.000Z")

const HEADER = "제목,요청자,수령처,금액,지급 예정일,분류,상태,처리일,연체 여부"

function record(index: number, overrides: Partial<PaymentListRecord> = {}): PaymentListRecord {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    title: `지급 요청 ${String(index).padStart(4, "0")}`,
    requester: "김민준",
    payee: "한빛출판",
    amount: 100_000,
    dueDate: "2026-12-01",
    status: "requested",
    category: "정산금",
    processedDate: null,
    lastEditedTime: "2026-11-01T00:00:00.000Z",
    ...overrides,
  }
}

// 연체 요청 1·연체 승인 1·미래 승인 1·지급완료 1·반려 1 + 페이지 크기보다 많은 요청 20
const FIXTURES: PaymentListRecord[] = [
  record(1, { dueDate: "2026-11-10", payee: "Acme Studio" }),
  record(2, { status: "approved", dueDate: "2026-11-14", category: "경비" }),
  record(3, { status: "approved", dueDate: "2026-11-30" }),
  record(4, { status: "paid", dueDate: "2026-11-01", processedDate: "2026-11-02" }),
  record(5, { status: "rejected", dueDate: "2026-11-05" }),
  ...Array.from({ length: 20 }, (_, i) => record(10 + i)),
]

function get(query = "") {
  return GET(new NextRequest(`http://localhost/api/payments/export${query}`))
}

/** 본문 텍스트를 BOM 포함 그대로 읽는다 (Response.text()는 BOM을 제거하므로 바이트로 디코딩) */
async function readBody(response: Response): Promise<string> {
  const bytes = new Uint8Array(await response.arrayBuffer())
  return new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes)
}

/** 데이터 행 (머리글·마지막 빈 줄 제외) */
async function dataLines(response: Response): Promise<string[]> {
  const lines = (await readBody(response)).split("\r\n")
  return lines.slice(1, -1)
}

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

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(NOW)
  vi.spyOn(console, "error").mockImplementation(() => {})
  getSessionMock.mockResolvedValue({ email: "demo@example.com", name: "데모" })
  listPaymentRecordsMock.mockResolvedValue(FIXTURES)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("GET /api/payments/export 인증", () => {
  it("세션이 없으면 401이고 데이터 함수를 호출하지 않는다", async () => {
    getSessionMock.mockResolvedValue(null)

    const response = await get()

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ message: "로그인이 필요합니다." })
    expect(listPaymentRecordsMock).not.toHaveBeenCalled()
  })
})

describe("GET /api/payments/export 입력 검증", () => {
  it.each([
    ["?status=foo", "올바르지 않은 지급 요청 상태입니다."],
    ["?category=없음", "올바르지 않은 분류입니다."],
    ["?overdue=false", "연체만 조건은 true만 허용합니다."],
    [`?q=${"가".repeat(101)}`, "검색어는 100자 이하여야 합니다."],
  ])("%s → 400 + 한국어 메시지", async (query, message) => {
    const response = await get(encodeURI(query))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ message })
    expect(listPaymentRecordsMock).not.toHaveBeenCalled()
  })
})

describe("GET /api/payments/export 응답 헤더", () => {
  it("CSV 형식·첨부 파일명(KST 날짜)·저장 금지 헤더", async () => {
    const response = await get()

    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8")
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    expect(response.headers.get("content-disposition")).toBe(
      `attachment; filename="payments-20261115.csv"; filename*=UTF-8''${encodeURIComponent("지급요청_20261115.csv")}`,
    )
    expect(response.headers.get("content-disposition")).toContain(
      "filename*=UTF-8''%EC%A7%80%EA%B8%89%EC%9A%94%EC%B2%AD_20261115.csv",
    )
  })

  it("UTC 15:00(KST 다음 날 0시)이면 파일명 날짜가 KST 다음 날", async () => {
    vi.setSystemTime(new Date("2026-11-15T15:00:00.000Z"))

    const response = await get()

    expect(response.headers.get("content-disposition")).toContain('filename="payments-20261116.csv"')
  })
})

describe("GET /api/payments/export 본문", () => {
  it("BOM + 머리글로 시작하고 CRLF로 끝난다", async () => {
    const body = await readBody(await get())

    expect(body.startsWith(`\uFEFF${HEADER}\r\n`)).toBe(true)
    expect(body.endsWith("\r\n")).toBe(true)
  })

  it("페이지 크기와 무관하게 필터 결과 전체를 담는다", async () => {
    const lines = await dataLines(await get())

    expect(lines).toHaveLength(FIXTURES.length)
  })

  it("page·pageSize는 결과에 영향이 없다", async () => {
    const all = await readBody(await get())
    const paged = await readBody(await get("?page=2&pageSize=1"))

    expect(paged).toBe(all)
  })

  it("목록과 같은 정렬(예정일 오름차순)", async () => {
    const lines = await dataLines(await get())

    expect(lines.slice(0, 3).map((line) => line.split(",")[0])).toEqual([
      "지급 요청 0004",
      "지급 요청 0005",
      "지급 요청 0001",
    ])
  })

  it("status=approved면 승인 건만", async () => {
    const lines = await dataLines(await get("?status=approved"))

    expect(lines).toEqual([
      "지급 요청 0002,김민준,한빛출판,100000,2026-11-14,경비,승인,,예",
      "지급 요청 0003,김민준,한빛출판,100000,2026-11-30,정산금,승인,,",
    ])
  })

  it("overdue·category·q 조건을 함께 적용한다", async () => {
    expect(await dataLines(await get("?overdue=true"))).toHaveLength(2)
    expect(await dataLines(await get(encodeURI("?category=경비")))).toHaveLength(1)
    expect((await dataLines(await get("?q=acme")))[0]).toContain("Acme Studio")
  })

  it("결과가 없으면 BOM + 머리글만", async () => {
    const body = await readBody(await get(encodeURI("?q=없는검색어")))

    expect(body).toBe(`\uFEFF${HEADER}\r\n`)
  })

  it("묶음 크기(500행)보다 많아도 모든 행을 순서대로 보낸다", async () => {
    const many = Array.from({ length: 1201 }, (_, i) => record(1000 + i))
    listPaymentRecordsMock.mockResolvedValue(many)

    const lines = await dataLines(await get())

    expect(lines).toHaveLength(1201)
    expect(lines[0]?.startsWith("지급 요청 1000,")).toBe(true)
    expect(lines.at(-1)?.startsWith("지급 요청 2200,")).toBe(true)
  })

  it("보안: 캐시 레코드에 섞인 민감 필드가 있어도 내보내지 않는다", async () => {
    listPaymentRecordsMock.mockResolvedValue([
      { ...record(1), account: "국민 123-456-7890", memo: "비밀 메모" } as PaymentListRecord,
    ])

    const body = await readBody(await get())

    expect(body).not.toContain("123-456-7890")
    expect(body).not.toContain("비밀 메모")
  })
})

describe("GET /api/payments/export Notion 오류", () => {
  it.each([
    ["429 rate_limited", notionError(APIErrorCode.RateLimited, 429), 503, "요청이 많아 잠시 후 다시 시도해 주세요."],
    ["404 object_not_found", notionError(APIErrorCode.ObjectNotFound, 404), 502, "Notion 연결을 확인해 주세요."],
    ["500", notionError(APIErrorCode.InternalServerError, 500), 502, "Notion 조회에 실패했습니다."],
  ])("%s → %i, 원문 메시지 미노출", async (_label, error, status, message) => {
    listPaymentRecordsMock.mockRejectedValue(error)

    const response = await get()
    const text = await response.text()

    expect(response.status).toBe(status)
    expect(JSON.parse(text)).toEqual({ message })
    expect(text).not.toContain("ntn_secret_value_123")
  })
})
