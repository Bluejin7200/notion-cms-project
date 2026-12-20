import { APIErrorCode, APIResponseError } from "@notionhq/client"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/payments/summary/route"
import { getSession } from "@/lib/auth/get-session"
import { findPaymentRecord, listPaymentsSnapshot } from "@/lib/payments/data"
import type { PaymentListRecord, PaymentsPreview, PaymentsSummary, PaymentsSummaryWithPreview } from "@/lib/payments/types"

// server-only는 react-server 조건이 없는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/get-session", () => ({ getSession: vi.fn() }))
// 데이터 진입점 모킹: listPaymentsSnapshot은 목록과 같은 getCachedPaymentsSnapshot(60초 태그 캐시)을 감싼다
vi.mock("@/lib/payments/data", () => ({ listPaymentsSnapshot: vi.fn(), findPaymentRecord: vi.fn() }))

const getSessionMock = vi.mocked(getSession)
const listPaymentsSnapshotMock = vi.mocked(listPaymentsSnapshot)

// 캐시에 저장된 시각 (Notion 조회 완료 시각)
const FETCHED_AT = "2026-11-15T00:59:30.000Z"
const findPaymentRecordMock = vi.mocked(findPaymentRecord)

// 고정 시각: UTC 2026-11-15(일) 15:30 = KST 2026-11-16(월) 00:30 → 새 주(11-16~11-22) 첫날
const NOW = new Date("2026-11-15T15:30:00.000Z")

function record(index: number, overrides: Partial<PaymentListRecord>): PaymentListRecord {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    title: `지급 요청 ${index}`,
    requester: "김민준",
    payee: "한빛출판",
    amount: 100_000,
    dueDate: "2026-11-20",
    status: "requested",
    category: "정산금",
    processedDate: null,
    lastEditedTime: "2026-11-01T00:00:00.000Z",
    ...overrides,
  }
}

// KST 오늘 2026-11-16(월) 기준 분포
const FIXTURES: PaymentListRecord[] = [
  record(1, { status: "requested", dueDate: "2026-11-10", amount: 100_000 }), // 연체 + 이번 달 (지난주)
  record(2, { status: "approved", dueDate: "2026-11-16", amount: 200_000 }), // 오늘 → 연체 아님, 주·달
  record(3, { status: "approved", dueDate: "2026-11-22", amount: 300_000 }), // 주 마지막 날(일), 주·달
  record(4, { status: "requested", dueDate: "2026-11-23", amount: 400_000 }), // 다음 주 → 달만
  record(5, { status: "requested", dueDate: null, amount: 500_000 }), // 예정일 없음 → 건수만
  record(6, { status: "approved", dueDate: "2026-12-01", amount: 600_000 }), // 다음 달 → 건수만
  record(7, { status: "paid", dueDate: "2026-11-17", amount: 700_000 }), // 지급완료 → 건수만
  record(8, { status: "rejected", dueDate: "2026-11-10", amount: 800_000 }), // 반려 → 연체 제외
  record(9, { status: "unknown", dueDate: "2026-11-10", amount: 900_000 }), // 알 수 없음
  record(10, { status: "requested", dueDate: "2026-11-18", amount: null }), // 금액 없음 → 0으로 합산
]

const EXPECTED: PaymentsSummary = {
  counts: { requested: 4, approved: 3, paid: 1, rejected: 1 },
  unknownCount: 1,
  thisWeekAmount: 500_000,
  thisMonthAmount: 1_000_000,
  overdue: { count: 1, amount: 100_000 },
}

// 미리보기 기대값 (KST 오늘 2026-11-16, 임박 범위 11-16~11-22)
// - 연체: 1번(11-10)만 (8번 반려·9번 알 수 없음 제외)
// - 임박: 2번(11-16 오늘), 10번(11-18), 3번(11-22 +6일). 4번(11-23 +7일)·7번(지급완료)·5번(예정일 없음) 제외
const EXPECTED_PREVIEW: PaymentsPreview = {
  overdue: {
    items: [
      { id: FIXTURES[0]!.id, title: "지급 요청 1", payee: "한빛출판", amount: 100_000, dueDate: "2026-11-10", status: "requested", isOverdue: true },
    ],
    total: 1,
  },
  upcoming: {
    items: [
      { id: FIXTURES[1]!.id, title: "지급 요청 2", payee: "한빛출판", amount: 200_000, dueDate: "2026-11-16", status: "approved", isOverdue: false },
      { id: FIXTURES[9]!.id, title: "지급 요청 10", payee: "한빛출판", amount: null, dueDate: "2026-11-18", status: "requested", isOverdue: false },
      { id: FIXTURES[2]!.id, title: "지급 요청 3", payee: "한빛출판", amount: 300_000, dueDate: "2026-11-22", status: "approved", isOverdue: false },
    ],
    total: 3,
  },
}

const EMPTY_PREVIEW: PaymentsPreview = {
  overdue: { items: [], total: 0 },
  upcoming: { items: [], total: 0 },
}

async function getJson() {
  const response = await GET()
  return { status: response.status, body: (await response.json()) as unknown }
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
})

afterAll(() => {
  vi.useRealTimers()
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.setSystemTime(NOW)
  getSessionMock.mockResolvedValue({ email: "demo@example.com", name: "데모" })
  listPaymentsSnapshotMock.mockResolvedValue({ records: FIXTURES, fetchedAt: FETCHED_AT })
})

describe("GET /api/payments/summary 인증", () => {
  it("세션이 없으면 401이고 데이터 함수를 호출하지 않는다", async () => {
    getSessionMock.mockResolvedValue(null)

    const { status, body } = await getJson()

    expect(status).toBe(401)
    expect(body).toEqual({ message: "로그인이 필요합니다." })
    expect(listPaymentsSnapshotMock).not.toHaveBeenCalled()
  })
})

describe("GET /api/payments/summary 정상 조회", () => {
  it("상태별 건수·주/월 합계·연체를 PaymentsSummary 형태로 반환한다", async () => {
    const { status, body } = await getJson()

    expect(status).toBe(200)
    expect(body).toEqual({ ...EXPECTED, preview: EXPECTED_PREVIEW, fetchedAt: FETCHED_AT })
  })

  it("상태별 건수 합 + unknownCount = 전체 건수", async () => {
    const { body } = await getJson()
    const summary = body as PaymentsSummary
    const countSum = Object.values(summary.counts).reduce((sum, count) => sum + count, 0)

    expect(countSum + summary.unknownCount).toBe(FIXTURES.length)
  })

  it("목록과 같은 캐시 진입점만 호출하고 단건(비캐시) 조회는 하지 않는다", async () => {
    await GET()

    expect(listPaymentsSnapshotMock).toHaveBeenCalledTimes(1)
    expect(findPaymentRecordMock).not.toHaveBeenCalled()
  })

  it("빈 데이터면 모두 0이다", async () => {
    listPaymentsSnapshotMock.mockResolvedValue({ records: [], fetchedAt: FETCHED_AT })

    const { body } = await getJson()

    expect(body).toEqual({
      counts: { requested: 0, approved: 0, paid: 0, rejected: 0 },
      unknownCount: 0,
      thisWeekAmount: 0,
      thisMonthAmount: 0,
      overdue: { count: 0, amount: 0 },
      preview: EMPTY_PREVIEW,
      fetchedAt: FETCHED_AT,
    })
  })
})

describe("GET /api/payments/summary KST 날짜 경계", () => {
  it("UTC로는 일요일이어도 KST 월요일이면 새 주(11-16~11-22)로 계산한다", async () => {
    const { body } = await getJson()

    // UTC 날짜(11-15)로 계산했다면 지난주(11-09~11-15) 범위라 100,000원이 된다
    expect((body as PaymentsSummary).thisWeekAmount).toBe(500_000)
  })

  it("KST 일요일 밤(11-15 23:59)에는 지난주(11-09~11-15) 범위로 계산한다", async () => {
    vi.setSystemTime(new Date("2026-11-15T14:59:00.000Z"))

    const { body } = await getJson()
    const summary = body as PaymentsSummary

    expect(summary.thisWeekAmount).toBe(100_000)
    expect(summary.overdue).toEqual({ count: 1, amount: 100_000 })
  })

  it("KST 다음 달 1일(UTC 전날 15:00)에는 새 달로 계산한다", async () => {
    vi.setSystemTime(new Date("2026-11-30T15:00:00.000Z")) // KST 2026-12-01 00:00

    const { body } = await getJson()
    const summary = body as PaymentsSummary

    // 12월 미지급: 6번(12-01, 오늘이라 연체 아님)만
    expect(summary.thisMonthAmount).toBe(600_000)
    // 11월 예정일이 지난 요청·승인: 1·2·3·4·10번
    expect(summary.overdue).toEqual({ count: 5, amount: 1_000_000 })
  })
})

describe("GET /api/payments/summary 연체·임박 미리보기 (F019)", () => {
  it("preview.overdue.total은 집계의 overdue.count와 같다", async () => {
    const { body } = await getJson()
    const summary = body as PaymentsSummaryWithPreview

    expect(summary.preview.overdue.total).toBe(summary.overdue.count)
  })

  it("미리보기 항목에는 허용한 필드만 있다 (계좌·메모·증빙·Notion 주소 없음)", async () => {
    // 캐시 레코드에 민감 필드가 섞여 들어와도 응답에 새지 않아야 한다
    const leaky = FIXTURES.map((item) => ({
      ...item,
      account: "국민 ***-1234",
      memo: "내부 메모",
      evidenceUrl: "https://example.com/evidence",
      notionUrl: "https://app.notion.com/p/secret",
    }))
    listPaymentsSnapshotMock.mockResolvedValue({ records: leaky, fetchedAt: FETCHED_AT })

    const { body } = await getJson()
    const { preview } = body as PaymentsSummaryWithPreview
    const items = [...preview.overdue.items, ...preview.upcoming.items]

    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      expect(Object.keys(item).sort()).toEqual(["amount", "dueDate", "id", "isOverdue", "payee", "status", "title"])
    }
    expect(JSON.stringify(preview)).not.toMatch(/\*\*\*-1234|내부 메모|evidence|secret/)
  })

  it("항목은 최대 5건이고 total은 전체 건수다", async () => {
    // 연체 7건: 11-01 ~ 11-07
    const many = Array.from({ length: 7 }, (_, index) =>
      record(100 + index, { status: "approved", dueDate: `2026-11-0${index + 1}` }),
    )
    listPaymentsSnapshotMock.mockResolvedValue({ records: many, fetchedAt: FETCHED_AT })

    const { body } = await getJson()
    const { preview, overdue } = body as PaymentsSummaryWithPreview

    expect(preview.overdue.items.map((item) => item.dueDate)).toEqual([
      "2026-11-01",
      "2026-11-02",
      "2026-11-03",
      "2026-11-04",
      "2026-11-05",
    ])
    expect(preview.overdue.total).toBe(7)
    expect(overdue.count).toBe(7)
  })

  it("UTC 15:00 실행이면 KST 다음 날을 오늘로 보고 임박을 계산한다", async () => {
    // UTC 2026-11-22 15:00 = KST 2026-11-23 00:00 → 임박 범위 11-23~11-29
    vi.setSystemTime(new Date("2026-11-22T15:00:00.000Z"))

    const { body } = await getJson()
    const { preview } = body as PaymentsSummaryWithPreview

    // UTC 날짜(11-22)로 계산했다면 3번(11-22)이 임박, 4번(11-23)도 임박이 된다
    expect(preview.upcoming.items.map((item) => item.dueDate)).toEqual(["2026-11-23"])
    // 3번(11-22)은 KST 기준 어제라 연체로 넘어간다
    expect(preview.overdue.items.map((item) => item.dueDate)).toContain("2026-11-22")
  })

  it("한 번만 조회해 집계와 미리보기를 함께 만든다", async () => {
    await GET()
    expect(listPaymentsSnapshotMock).toHaveBeenCalledTimes(1)
  })
})

describe("GET /api/payments/summary Notion 오류", () => {
  it("rate_limited → 503", async () => {
    listPaymentsSnapshotMock.mockRejectedValue(notionError(APIErrorCode.RateLimited, 429))

    const { status, body } = await getJson()

    expect(status).toBe(503)
    expect(JSON.stringify(body)).not.toContain("ntn_secret")
  })

  it.each([
    ["object_not_found", notionError(APIErrorCode.ObjectNotFound, 404)],
    ["unauthorized", notionError(APIErrorCode.Unauthorized, 401)],
    ["알 수 없는 오류", new Error(RAW_MESSAGE)],
  ])("%s → 502, 원문 메시지 노출 없음", async (_, error) => {
    listPaymentsSnapshotMock.mockRejectedValue(error)

    const { status, body } = await getJson()

    expect(status).toBe(502)
    expect(JSON.stringify(body)).not.toContain("ntn_secret")
  })
})
