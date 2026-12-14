import { describe, expect, it } from "vitest"

import {
  paymentStatusRequestSchema,
  REJECT_REASON_MAX_LENGTH,
  rejectReasonFormSchema,
} from "@/lib/validations/payment-status"

const LAST_EDITED = "2026-12-13T13:56:00.000Z"
const REASON_REQUIRED = "반려 사유를 입력해 주세요."
const REASON_TOO_LONG = "반려 사유는 2000자 이하로 입력해 주세요."
const INVALID_ACTION = "올바르지 않은 처리 동작입니다."
const INVALID_TIME = "수정 시각 정보가 올바르지 않습니다. 새로고침 후 다시 시도해 주세요."

/** 실패 결과의 첫 오류 메시지 */
function firstMessage(input: unknown): string | undefined {
  const result = paymentStatusRequestSchema.safeParse(input)
  expect(result.success).toBe(false)
  return result.error?.issues[0]?.message
}

describe("paymentStatusRequestSchema 정상", () => {
  it.each(["approve", "pay"] as const)("%s는 사유 없이 통과한다", (action) => {
    expect(paymentStatusRequestSchema.parse({ action, lastEditedTime: LAST_EDITED })).toEqual({
      action,
      lastEditedTime: LAST_EDITED,
    })
  })

  it("approve에 사유를 보내도 결과에는 남지 않는다", () => {
    const result = paymentStatusRequestSchema.parse({
      action: "approve",
      reason: "무시됨",
      lastEditedTime: LAST_EDITED,
    })
    expect(result).not.toHaveProperty("reason")
  })

  it("reject는 사유 앞뒤 공백을 제거해 통과한다", () => {
    expect(
      paymentStatusRequestSchema.parse({
        action: "reject",
        reason: "  증빙 누락  ",
        lastEditedTime: LAST_EDITED,
      }),
    ).toEqual({ action: "reject", reason: "증빙 누락", lastEditedTime: LAST_EDITED })
  })

  it.each(["2026-12-13T13:56:00Z", "2026-12-13T13:56:00.123Z"])(
    "lastEditedTime %s 형식을 허용한다",
    (lastEditedTime) => {
      expect(paymentStatusRequestSchema.safeParse({ action: "pay", lastEditedTime }).success).toBe(true)
    },
  )
})

describe("paymentStatusRequestSchema 실패", () => {
  it.each(["foo", "APPROVE", "", undefined])("알 수 없는 action %o는 거부한다", (action) => {
    expect(firstMessage({ action, lastEditedTime: LAST_EDITED })).toBe(INVALID_ACTION)
  })

  it.each([
    ["누락", undefined],
    ["빈 문자열", ""],
    ["ISO 형식 아님", "x"],
    ["분 단위(초 없음)", "2026-12-13T13:56Z"],
    ["시간대 없음", "2026-12-13T13:56:00"],
  ])("lastEditedTime %s는 거부한다", (_label, lastEditedTime) => {
    expect(firstMessage({ action: "approve", lastEditedTime })).toBe(INVALID_TIME)
  })

  it("reject에 사유가 없으면 거부한다", () => {
    expect(firstMessage({ action: "reject", lastEditedTime: LAST_EDITED })).toBe(REASON_REQUIRED)
  })

  it("reject 사유가 공백뿐이면 lastEditedTime 오류보다 사유 오류를 먼저 알린다", () => {
    expect(firstMessage({ action: "reject", reason: "   ", lastEditedTime: "x" })).toBe(REASON_REQUIRED)
  })

  it("요청 본문이 객체가 아니면 거부한다", () => {
    expect(paymentStatusRequestSchema.safeParse(null).success).toBe(false)
  })
})

describe("반려 사유 길이 경계값", () => {
  const max = "가".repeat(REJECT_REASON_MAX_LENGTH)

  it.each([
    ["공백만", "   \n\t ", false],
    ["1자", "가", true],
    ["2000자", max, true],
    ["2001자", `${max}가`, false],
    ["앞뒤 공백 포함 2002자(trim 후 2000자)", ` ${max} `, true],
  ])("%s → 통과 여부 %s", (_label, reason, expected) => {
    const result = paymentStatusRequestSchema.safeParse({
      action: "reject",
      reason,
      lastEditedTime: LAST_EDITED,
    })
    expect(result.success).toBe(expected)
  })

  it("2001자는 길이 초과 메시지를 반환한다", () => {
    expect(firstMessage({ action: "reject", reason: `${max}가`, lastEditedTime: LAST_EDITED })).toBe(
      REASON_TOO_LONG,
    )
  })
})

describe("rejectReasonFormSchema", () => {
  it("사유를 trim해 통과한다", () => {
    expect(rejectReasonFormSchema.parse({ reason: "  금액 불일치 " })).toEqual({ reason: "금액 불일치" })
  })

  it.each([
    ["", REASON_REQUIRED],
    ["   ", REASON_REQUIRED],
    ["가".repeat(REJECT_REASON_MAX_LENGTH + 1), REASON_TOO_LONG],
  ])("사유 %#번 입력은 요청 스키마와 같은 한국어 메시지로 거부한다", (reason, message) => {
    const result = rejectReasonFormSchema.safeParse({ reason })
    expect(result.error?.issues[0]?.message).toBe(message)
  })
})
