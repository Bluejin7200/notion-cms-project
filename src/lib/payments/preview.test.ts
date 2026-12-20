import { describe, expect, it } from "vitest"

import { buildPaymentsPreview, PAYMENTS_PREVIEW_LIMIT } from "@/lib/payments/preview"
import type { PaymentListRecord } from "@/lib/payments/types"

const TODAY = "2026-12-18"

function makeRecord(overrides: Partial<PaymentListRecord>): PaymentListRecord {
  return {
    id: "id",
    title: "제목",
    requester: "요청자",
    payee: "수령처",
    amount: 10_000,
    dueDate: TODAY,
    status: "requested",
    category: "기타",
    processedDate: null,
    lastEditedTime: "2026-12-01T00:00:00.000Z",
    ...overrides,
  }
}

/** 연체 n건 (12-17, 12-16, ... 순으로 하루씩 앞) */
function overdueRecords(count: number): PaymentListRecord[] {
  return Array.from({ length: count }, (_, index) =>
    makeRecord({ id: `o${index + 1}`, title: `연체 ${index + 1}`, dueDate: `2026-12-${String(17 - index).padStart(2, "0")}` }),
  )
}

const PREVIEW_ITEM_KEYS = ["amount", "dueDate", "id", "isOverdue", "payee", "status", "title"]

describe("buildPaymentsPreview (F019)", () => {
  it("기본 미리보기 건수는 5", () => {
    expect(PAYMENTS_PREVIEW_LIMIT).toBe(5)
  })

  it("0건이면 둘 다 빈 목록", () => {
    expect(buildPaymentsPreview([], TODAY)).toEqual({
      overdue: { items: [], total: 0 },
      upcoming: { items: [], total: 0 },
    })
  })

  it("3건이면 모두 담고 total 3", () => {
    const preview = buildPaymentsPreview(overdueRecords(3), TODAY)
    expect(preview.overdue.total).toBe(3)
    expect(preview.overdue.items).toHaveLength(3)
    expect(preview.upcoming).toEqual({ items: [], total: 0 })
  })

  it("7건이면 예정일 빠른 순 상위 5건, total 7", () => {
    const preview = buildPaymentsPreview(overdueRecords(7), TODAY)
    expect(preview.overdue.total).toBe(7)
    // 가장 오래된 연체(12-11)부터
    expect(preview.overdue.items.map((item) => item.id)).toEqual(["o7", "o6", "o5", "o4", "o3"])
  })

  it("limit을 바꿀 수 있다", () => {
    expect(buildPaymentsPreview(overdueRecords(7), TODAY, { limit: 2 }).overdue.items).toHaveLength(2)
  })

  it("연체·임박으로 나누고 대상이 아닌 건은 뺀다", () => {
    const records = [
      makeRecord({ id: "late", status: "approved", dueDate: "2026-12-10" }),
      makeRecord({ id: "today", status: "requested", dueDate: "2026-12-18" }),
      makeRecord({ id: "plus6", status: "approved", dueDate: "2026-12-24" }),
      makeRecord({ id: "plus7", status: "approved", dueDate: "2026-12-25" }),
      makeRecord({ id: "paid", status: "paid", dueDate: "2026-12-19" }),
      makeRecord({ id: "rejected-late", status: "rejected", dueDate: "2026-12-01" }),
      makeRecord({ id: "unknown", status: "unknown", dueDate: "2026-12-19" }),
      makeRecord({ id: "no-date", status: "requested", dueDate: null }),
    ]
    const preview = buildPaymentsPreview(records, TODAY)

    expect(preview.overdue).toMatchObject({ total: 1, items: [{ id: "late", isOverdue: true }] })
    expect(preview.upcoming.total).toBe(2)
    expect(preview.upcoming.items.map((item) => item.id)).toEqual(["today", "plus6"])
    expect(preview.upcoming.items.every((item) => !item.isOverdue)).toBe(true)
  })

  it("같은 예정일은 제목 순 (목록 정렬과 같음)", () => {
    const records = [
      makeRecord({ id: "b", title: "나 건", dueDate: "2026-12-20" }),
      makeRecord({ id: "a", title: "가 건", dueDate: "2026-12-20" }),
      makeRecord({ id: "c", title: "다 건", dueDate: "2026-12-19" }),
    ]
    expect(buildPaymentsPreview(records, TODAY).upcoming.items.map((item) => item.id)).toEqual(["c", "a", "b"])
  })

  it("항목에는 허용한 필드만 담는다 (요청자·분류·처리일·수정 시각 없음)", () => {
    const record = { ...makeRecord({ id: "x", dueDate: "2026-12-01" }), account: "국민 ***-1234", memo: "메모" }
    const [item] = buildPaymentsPreview([record], TODAY).overdue.items
    expect(Object.keys(item ?? {}).sort()).toEqual(PREVIEW_ITEM_KEYS)
  })

  it("입력 배열을 바꾸지 않는다", () => {
    const input = overdueRecords(4)
    const snapshot = input.map((record) => record.id)
    buildPaymentsPreview(input, TODAY)
    expect(input.map((record) => record.id)).toEqual(snapshot)
  })
})
