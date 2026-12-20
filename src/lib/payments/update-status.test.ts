import { APIErrorCode, APIResponseError } from "@notionhq/client"
import { describe, expect, it, vi } from "vitest"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

const { getPaymentRecord, updatePaymentPage } = vi.hoisted(() => ({
  getPaymentRecord: vi.fn(),
  updatePaymentPage: vi.fn(),
}))

vi.mock("@/lib/notion/payments-repository", () => ({ getPaymentRecord, updatePaymentPage }))

import {
  PaymentConflictError,
  PaymentNotFoundError,
  PaymentTransitionError,
} from "@/lib/notion/errors"
import type { PaymentAction } from "@/lib/payments/transitions"
import type { PaymentRecord, PaymentStatusOrUnknown } from "@/lib/payments/types"
import { updatePaymentStatus, type UpdatePaymentStatusInput } from "@/lib/payments/update-status"

const LAST_EDITED = "2026-12-14T01:23:00.000Z"
// KST 2026-12-17 10:00
const NOW = new Date("2026-12-17T01:00:00Z")

function makeRecord(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: "page-1",
    title: "11월 정산금",
    requester: "김요청",
    payee: "샘플상사",
    account: "국민 ***-1234",
    amount: 1_500_000,
    dueDate: "2026-12-13",
    status: "requested",
    category: "정산금",
    evidenceUrl: "https://example.com/evidence.pdf",
    rejectReason: "",
    processedDate: null,
    memo: "샘플 메모",
    lastEditedTime: LAST_EDITED,
    notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
    ...overrides,
  }
}

function makeInput(action: PaymentAction, extra: { reason?: string; lastEditedTime?: string } = {}) {
  const lastEditedTime = extra.lastEditedTime ?? LAST_EDITED
  const input: UpdatePaymentStatusInput =
    action === "reject"
      ? { id: "page-1", action, reason: extra.reason ?? "증빙 누락", lastEditedTime }
      : { id: "page-1", action, lastEditedTime }
  return input
}

// 쓰기 결과 대역: 주어진 레코드를 갱신 결과로 돌려준다
function echoUpdate(base: PaymentRecord) {
  updatePaymentPage.mockImplementationOnce(async () => base)
}

function writtenProperties(): Record<string, unknown> {
  expect(updatePaymentPage).toHaveBeenCalledTimes(1)
  return updatePaymentPage.mock.calls[0][1]
}

function notionError(code: APIErrorCode, status: number) {
  return new APIResponseError({
    code,
    status,
    message: "notion error",
    headers: new Headers(),
    rawBodyText: "{}",
    additional_data: undefined,
    request_id: undefined,
  })
}

describe("updatePaymentStatus — 허용 전이", () => {
  it.each<[PaymentStatusOrUnknown, PaymentAction, string]>([
    ["requested", "approve", "승인"],
    ["requested", "reject", "반려"],
    ["approved", "pay", "지급완료"],
    ["approved", "reject", "반려"],
  ])("%s → %s: pages.update 1회, 상태 옵션 이름 %s", async (status, action, optionName) => {
    getPaymentRecord.mockResolvedValueOnce(makeRecord({ status }))
    echoUpdate(makeRecord({ status: "approved" }))

    await updatePaymentStatus(makeInput(action), NOW)

    expect(getPaymentRecord).toHaveBeenCalledWith("page-1")
    expect(updatePaymentPage).toHaveBeenCalledWith("page-1", expect.any(Object))
    const properties = writtenProperties()
    expect(properties["상태"]).toEqual({ status: { name: optionName } })
    expect(properties["처리일"]).toEqual({ date: { start: "2026-12-17" } })
  })
})

describe("updatePaymentStatus — 불허 전이", () => {
  it.each<[PaymentStatusOrUnknown, PaymentAction]>([
    ["requested", "pay"],
    ["paid", "reject"],
    ["paid", "approve"],
    ["rejected", "approve"],
    ["unknown", "approve"],
    ["unknown", "reject"],
  ])("%s → %s: PaymentTransitionError, 쓰기 0회", async (status, action) => {
    getPaymentRecord.mockResolvedValueOnce(makeRecord({ status }))

    await expect(updatePaymentStatus(makeInput(action), NOW)).rejects.toBeInstanceOf(PaymentTransitionError)
    expect(updatePaymentPage).not.toHaveBeenCalled()
  })
})

describe("updatePaymentStatus — 충돌·없음", () => {
  it("lastEditedTime 불일치 → PaymentConflictError, 쓰기 0회", async () => {
    getPaymentRecord.mockResolvedValueOnce(makeRecord({ lastEditedTime: "2026-12-15T00:00:00.000Z" }))

    await expect(updatePaymentStatus(makeInput("approve"), NOW)).rejects.toBeInstanceOf(PaymentConflictError)
    expect(updatePaymentPage).not.toHaveBeenCalled()
  })

  it("충돌 검사가 전이 검사보다 먼저다 (불허 전이 + 불일치 → 409)", async () => {
    getPaymentRecord.mockResolvedValueOnce(
      makeRecord({ status: "paid", lastEditedTime: "2026-12-15T00:00:00.000Z" }),
    )

    await expect(updatePaymentStatus(makeInput("approve"), NOW)).rejects.toBeInstanceOf(PaymentConflictError)
  })

  it("재조회 결과 없음 → PaymentNotFoundError, 쓰기 0회", async () => {
    getPaymentRecord.mockResolvedValueOnce(null)

    await expect(updatePaymentStatus(makeInput("approve"), NOW)).rejects.toBeInstanceOf(PaymentNotFoundError)
    expect(updatePaymentPage).not.toHaveBeenCalled()
  })

  it("쓰기 후 갱신 레코드가 없으면 PaymentNotFoundError", async () => {
    getPaymentRecord.mockResolvedValueOnce(makeRecord())
    updatePaymentPage.mockResolvedValueOnce(null)

    await expect(updatePaymentStatus(makeInput("approve"), NOW)).rejects.toBeInstanceOf(PaymentNotFoundError)
  })
})

describe("updatePaymentStatus — 처리일 KST 경계", () => {
  it.each([
    ["2026-11-15T15:30:00Z", "2026-11-16"],
    ["2026-11-15T14:59:59Z", "2026-11-15"],
  ])("now %s → 처리일 %s", async (iso, expected) => {
    getPaymentRecord.mockResolvedValueOnce(makeRecord())
    echoUpdate(makeRecord({ status: "approved" }))

    await updatePaymentStatus(makeInput("approve"), new Date(iso))

    expect(writtenProperties()["처리일"]).toEqual({ date: { start: expected } })
  })
})

describe("updatePaymentStatus — 반려 사유", () => {
  it("반려: trim된 사유를 기록한다", async () => {
    getPaymentRecord.mockResolvedValueOnce(makeRecord())
    echoUpdate(makeRecord({ status: "rejected" }))

    await updatePaymentStatus(makeInput("reject", { reason: "  증빙 누락  " }), NOW)

    expect(writtenProperties()["반려 사유"]).toEqual({ rich_text: [{ text: { content: "증빙 누락" } }] })
  })

  it.each<PaymentAction>(["approve", "pay"])("%s: 반려 사유 속성을 페이로드에 넣지 않는다", async (action) => {
    getPaymentRecord.mockResolvedValueOnce(
      makeRecord({ status: action === "pay" ? "approved" : "requested", rejectReason: "이전 사유" }),
    )
    echoUpdate(makeRecord({ status: "approved" }))

    await updatePaymentStatus(makeInput(action), NOW)

    expect(writtenProperties()).not.toHaveProperty("반려 사유")
  })
})

describe("updatePaymentStatus — Notion 오류·반환값", () => {
  it.each([
    ["429 rate_limited", notionError(APIErrorCode.RateLimited, 429)],
    ["409 conflict_error", notionError(APIErrorCode.ConflictError, 409)],
  ])("쓰기 중 %s → 그대로 전파", async (_label, error) => {
    getPaymentRecord.mockResolvedValueOnce(makeRecord())
    updatePaymentPage.mockRejectedValueOnce(error)

    await expect(updatePaymentStatus(makeInput("approve"), NOW)).rejects.toBe(error)
  })

  it("재조회 중 Notion 오류 → 그대로 전파, 쓰기 0회", async () => {
    const error = notionError(APIErrorCode.Unauthorized, 401)
    getPaymentRecord.mockRejectedValueOnce(error)

    await expect(updatePaymentStatus(makeInput("approve"), NOW)).rejects.toBe(error)
    expect(updatePaymentPage).not.toHaveBeenCalled()
  })

  it("갱신된 상세를 반환한다 (계좌 마스킹 검사·증빙 링크·연체 판단 적용)", async () => {
    getPaymentRecord.mockResolvedValueOnce(makeRecord())
    echoUpdate(
      makeRecord({
        status: "approved",
        processedDate: "2026-12-17",
        account: "123456789012",
        lastEditedTime: "2026-12-17T01:00:00.000Z",
      }),
    )

    const detail = await updatePaymentStatus(makeInput("approve"), NOW)

    expect(detail).toMatchObject({
      id: "page-1",
      status: "approved",
      processedDate: "2026-12-17",
      lastEditedTime: "2026-12-17T01:00:00.000Z",
      accountMaskWarning: true,
      evidence: { kind: "valid", url: "https://example.com/evidence.pdf" },
      // 예정일 2026-12-13 < KST 오늘 2026-12-17, 승인 상태 → 연체
      isOverdue: true,
    })
    expect(detail.account).not.toContain("123456789012")
  })
})
