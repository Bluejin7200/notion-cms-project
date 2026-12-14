import { describe, expect, it } from "vitest"

import {
  ACCOUNT_MASK_PATTERN,
  HIDDEN_ACCOUNT_TEXT,
  isMaskedAccount,
  isOverdue,
  toEvidenceLink,
  toSafeAccount,
} from "@/lib/payments/rules"
import type { PaymentStatusOrUnknown } from "@/lib/payments/types"

const TODAY = "2026-12-14"
const YESTERDAY = "2026-12-13"
const TOMORROW = "2026-12-15"

describe("isOverdue", () => {
  // 5상태 × (어제 / 오늘 / 내일 / 빈 값) — 요청·승인 + 어제만 연체
  const statuses: PaymentStatusOrUnknown[] = ["requested", "approved", "paid", "rejected", "unknown"]
  const dueDates: [string, string | null][] = [
    ["어제", YESTERDAY],
    ["오늘", TODAY],
    ["내일", TOMORROW],
    ["빈 값", null],
  ]
  const cases = statuses.flatMap((status) =>
    dueDates.map(([label, dueDate]) => {
      const expected = (status === "requested" || status === "approved") && label === "어제"
      return [status, label, dueDate, expected] as const
    }),
  )

  it.each(cases)("상태 %s, 예정일 %s(%s) → 연체 %s", (status, _label, dueDate, expected) => {
    expect(isOverdue({ status, dueDate }, TODAY)).toBe(expected)
  })

  it("예정일이 오늘이면 연체가 아니다", () => {
    expect(isOverdue({ status: "requested", dueDate: TODAY }, TODAY)).toBe(false)
  })

  it("월말·연말을 넘는 어제도 연체다", () => {
    expect(isOverdue({ status: "requested", dueDate: "2026-11-30" }, "2026-12-01")).toBe(true)
    expect(isOverdue({ status: "approved", dueDate: "2026-12-31" }, "2027-01-01")).toBe(true)
  })

  it("빈 문자열 예정일은 연체가 아니다", () => {
    expect(isOverdue({ status: "requested", dueDate: "" }, TODAY)).toBe(false)
  })
})

describe("계좌 마스킹", () => {
  it.each(["국민 ***-1234", "카카오뱅크 ***-0001", "신한 ***-9999"])("%j는 마스킹 형식이다", (value) => {
    expect(isMaskedAccount(value)).toBe(true)
    expect(ACCOUNT_MASK_PATTERN.test(value)).toBe(true)
    expect(toSafeAccount(value)).toEqual({ account: value, warning: false })
  })

  it.each([
    ["원문 계좌번호", "국민 123456789012"],
    ["하이픈 원문", "국민 123-456-789012"],
    ["은행명 없음", "***-1234"],
    ["3자리", "국민 ***-123"],
    ["5자리", "국민 ***-12345"],
    ["별표 2개", "국민 **-1234"],
    ["앞 공백", " 국민 ***-1234"],
    ["뒤 공백", "국민 ***-1234 "],
    ["공백 2칸", "국민  ***-1234"],
    ["공백만", "   "],
  ])("%s(%j)는 가림 + 경고", (_, value) => {
    expect(isMaskedAccount(value)).toBe(false)
    expect(toSafeAccount(value)).toEqual({ account: HIDDEN_ACCOUNT_TEXT, warning: true })
  })

  it("가림 값에는 원문이 남지 않는다", () => {
    expect(toSafeAccount("국민 123456789012").account).not.toContain("1234")
  })

  it("빈 값은 경고 없이 빈 값이다", () => {
    expect(toSafeAccount("")).toEqual({ account: "", warning: false })
  })
})

describe("toEvidenceLink", () => {
  it.each(["https://example.com/doc.pdf", "http://example.com/a?b=1#c"])("%j는 valid 링크다", (url) => {
    expect(toEvidenceLink(url)).toEqual({ kind: "valid", url })
  })

  it("앞뒤 공백은 지우고 판정한다", () => {
    expect(toEvidenceLink("  https://example.com/doc  ")).toEqual({
      kind: "valid",
      url: "https://example.com/doc",
    })
  })

  it("대문자 프로토콜도 정규화해 허용한다", () => {
    expect(toEvidenceLink("HTTPS://Example.com/doc")).toEqual({ kind: "valid", url: "https://example.com/doc" })
  })

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "ftp://example.com/file",
    "data:text/html,<script>alert(1)</script>",
    "mailto:a@example.com",
    "not a url",
    "//example.com",
    "/relative/path",
  ])("%j는 invalid다", (url) => {
    expect(toEvidenceLink(url)).toEqual({ kind: "invalid" })
  })

  it.each([null, "", "   "])("%j는 none이다", (url) => {
    expect(toEvidenceLink(url)).toEqual({ kind: "none" })
  })
})
