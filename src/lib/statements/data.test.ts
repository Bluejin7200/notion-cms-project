import { APIErrorCode, APIResponseError } from "@notionhq/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { findPaymentRecord } from "@/lib/payments/data"
import type { PaymentRecord, PaymentStatusOrUnknown } from "@/lib/payments/types"
import { getStatement } from "@/lib/statements/data"
import { createStatementToken } from "@/lib/statements/token"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))
vi.mock("@/lib/payments/data", () => ({ findPaymentRecord: vi.fn() }))

const findMock = vi.mocked(findPaymentRecord)

const NOW = new Date("2026-12-20T03:00:00Z")
const ID = "43589e5a-e306-8126-b958-ea825723a0b9"

function makeRecord(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: ID,
    title: "웹사이트 유지보수 용역비",
    requester: "김민수",
    payee: "주식회사 한빛",
    account: "국민 ***-1234",
    amount: 1_500_000,
    dueDate: "2026-12-15",
    status: "paid",
    category: "용역비",
    evidenceUrl: "https://example.com/evidence",
    rejectReason: "",
    processedDate: "2026-12-18",
    memo: "내부 메모 원문",
    lastEditedTime: "2026-12-18T05:00:00.000Z",
    notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
    ...overrides,
  }
}

function notionError(code: APIErrorCode, status: number) {
  return new APIResponseError({
    code,
    status,
    message: "raw",
    headers: {},
    rawBodyText: "raw",
    additional_data: undefined,
    request_id: undefined,
  })
}

const validToken = () => createStatementToken(ID, NOW.getTime()).token

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("SESSION_SECRET", "s".repeat(32))
  findMock.mockResolvedValue(makeRecord())
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("getStatement", () => {
  it("지급완료 건 + 유효 토큰 → ok, 메모 등 노출 금지 값 없음", async () => {
    const result = await getStatement(ID, validToken(), NOW)

    expect(result.kind).toBe("ok")
    expect(result.kind === "ok" && result.statement.title).toBe("웹사이트 유지보수 용역비")
    expect(JSON.stringify(result)).not.toContain("내부 메모 원문")
    expect(findMock).toHaveBeenCalledWith(ID)
  })

  describe("토큰 검증 실패 → not-found, Notion 미호출", () => {
    it.each([
      ["위조", () => "forged.token"],
      ["형식 오류", () => "no-dot"],
      ["빈 토큰", () => ""],
      ["토큰 없음", () => null],
      ["만료", () => createStatementToken(ID, NOW.getTime(), 0).token],
      ["다른 id의 토큰", () => createStatementToken("43589e5a-e306-81ad-9436-f667f4e20d4f", NOW.getTime()).token],
    ])("%s", async (_label, makeToken) => {
      expect(await getStatement(ID, makeToken(), NOW)).toEqual({ kind: "not-found" })
      expect(findMock).not.toHaveBeenCalled()
    })
  })

  it("레코드가 없으면 not-found", async () => {
    findMock.mockResolvedValue(null)
    expect(await getStatement(ID, validToken(), NOW)).toEqual({ kind: "not-found" })
  })

  it.each<PaymentStatusOrUnknown>(["requested", "approved", "rejected", "unknown"])(
    "상태 %s → not-found (조회 시점 재확인)",
    async (status) => {
      findMock.mockResolvedValue(makeRecord({ status }))
      expect(await getStatement(ID, validToken(), NOW)).toEqual({ kind: "not-found" })
    },
  )

  it("잘못된 id 형식(validation_error) → not-found", async () => {
    findMock.mockRejectedValue(notionError(APIErrorCode.ValidationError, 400))
    expect(await getStatement(ID, validToken(), NOW)).toEqual({ kind: "not-found" })
  })

  it.each([
    ["429 rate_limited", APIErrorCode.RateLimited, 429],
    ["401 unauthorized", APIErrorCode.Unauthorized, 401],
    ["503 service_unavailable", APIErrorCode.ServiceUnavailable, 503],
  ])("Notion %s는 그대로 throw (호출자가 일시 장애 안내)", async (_label, code, status) => {
    findMock.mockRejectedValue(notionError(code, status))
    await expect(getStatement(ID, validToken(), NOW)).rejects.toBeInstanceOf(APIResponseError)
  })

  it("만료 시각은 토큰의 exp를 KST 날짜로 담는다", async () => {
    const result = await getStatement(ID, validToken(), NOW)
    expect(result.kind === "ok" && result.statement.expiresAt).toBe("2027-01-19")
  })
})
