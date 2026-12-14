import { describe, expect, it } from "vitest"

import {
  canTransition,
  getAllowedActions,
  getNextStatus,
  PAYMENT_ACTION_LABELS,
  PAYMENT_ACTIONS,
  type PaymentAction,
} from "@/lib/payments/transitions"
import type { PaymentStatus, PaymentStatusOrUnknown } from "@/lib/payments/types"

// PRD "상태 전이 규칙" 표: 5상태 × 3동작 = 15조합
const TRANSITION_TABLE: [PaymentStatusOrUnknown, PaymentAction, boolean][] = [
  ["requested", "approve", true],
  ["requested", "pay", false],
  ["requested", "reject", true],
  ["approved", "approve", false],
  ["approved", "pay", true],
  ["approved", "reject", true],
  ["paid", "approve", false],
  ["paid", "pay", false],
  ["paid", "reject", false],
  ["rejected", "approve", false],
  ["rejected", "pay", false],
  ["rejected", "reject", false],
  ["unknown", "approve", false],
  ["unknown", "pay", false],
  ["unknown", "reject", false],
]

describe("canTransition", () => {
  it("전이 표가 5상태 × 3동작 전 조합을 담고 있다", () => {
    const keys = new Set(TRANSITION_TABLE.map(([status, action]) => `${status}:${action}`))
    expect(keys.size).toBe(15)
  })

  it.each(TRANSITION_TABLE)("%s 상태에서 %s 동작 허용 여부는 %s이다", (status, action, expected) => {
    expect(canTransition(status, action)).toBe(expected)
  })
})

describe("getAllowedActions", () => {
  it.each<[PaymentStatusOrUnknown, PaymentAction[]]>([
    ["requested", ["approve", "reject"]],
    ["approved", ["pay", "reject"]],
    ["paid", []],
    ["rejected", []],
    ["unknown", []],
  ])("%s 상태의 허용 동작은 %o이다", (status, expected) => {
    expect(getAllowedActions(status)).toEqual(expected)
  })

  it("허용 동작 목록은 canTransition과 일치한다", () => {
    for (const [status, action, expected] of TRANSITION_TABLE) {
      expect(getAllowedActions(status).includes(action)).toBe(expected)
    }
  })

  it("반환된 배열을 바꿔도 규칙 표는 바뀌지 않는다", () => {
    const actions = getAllowedActions("requested")
    actions.push("pay")
    expect(getAllowedActions("requested")).toEqual(["approve", "reject"])
    expect(canTransition("requested", "pay")).toBe(false)
  })
})

describe("getNextStatus", () => {
  it.each<[PaymentAction, PaymentStatus]>([
    ["approve", "approved"],
    ["pay", "paid"],
    ["reject", "rejected"],
  ])("%s 동작 후 상태는 %s이다", (action, expected) => {
    expect(getNextStatus(action)).toBe(expected)
  })
})

describe("PAYMENT_ACTION_LABELS", () => {
  it("동작 라벨이 승인·지급완료·반려이다", () => {
    expect(PAYMENT_ACTIONS.map((action) => PAYMENT_ACTION_LABELS[action])).toEqual([
      "승인",
      "지급완료",
      "반려",
    ])
  })
})
