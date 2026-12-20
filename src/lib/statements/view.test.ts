import { describe, expect, it } from "vitest"

import type { PaymentRecord, PaymentStatusOrUnknown } from "@/lib/payments/types"
import {
  buildStatementAsciiFileName,
  buildStatementFileName,
  toStatement,
} from "@/lib/statements/view"

const NOW = new Date("2026-12-20T03:00:00Z") // KST 2026-12-20 12:00
// 2027-01-19T03:00:00Z (KST 2027-01-19 12:00)
const EXP_SEC = Date.UTC(2027, 0, 19, 3, 0, 0) / 1000

function makeRecord(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: "43589e5a-e306-8126-b958-ea825723a0b9",
    title: "웹사이트 유지보수 용역비",
    requester: "김민수",
    payee: "주식회사 한빛",
    account: "국민 ***-1234",
    amount: 1_500_000,
    dueDate: "2026-12-15",
    status: "paid",
    category: "용역비",
    evidenceUrl: "https://example.com/evidence/secret.pdf",
    rejectReason: "내부 반려 사유 원문",
    processedDate: "2026-12-18",
    memo: "내부 메모 원문",
    lastEditedTime: "2026-12-18T05:00:00.000Z",
    notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
    ...overrides,
  }
}

const ALLOWED_KEYS = [
  "title",
  "requester",
  "payee",
  "account",
  "amount",
  "category",
  "dueDate",
  "paidDate",
  "issuedAt",
  "expiresAt",
  "statusLabel",
  "fileName",
]

describe("toStatement", () => {
  it.each<[PaymentStatusOrUnknown, boolean]>([
    ["paid", true],
    ["requested", false],
    ["approved", false],
    ["rejected", false],
    ["unknown", false],
  ])("상태 %s → 내역서 %s", (status, expected) => {
    const result = toStatement(makeRecord({ status }), NOW, EXP_SEC)
    expect(result !== null).toBe(expected)
  })

  it("지급완료 건을 공개용 필드로 변환한다", () => {
    expect(toStatement(makeRecord(), NOW, EXP_SEC)).toEqual({
      title: "웹사이트 유지보수 용역비",
      requester: "김민수",
      payee: "주식회사 한빛",
      account: "국민 ***-1234",
      amount: 1_500_000,
      category: "용역비",
      dueDate: "2026-12-15",
      paidDate: "2026-12-18",
      issuedAt: "2026-12-20 12:00",
      expiresAt: "2027-01-19",
      statusLabel: "지급완료",
      fileName: "지급내역서_웹사이트_유지보수_용역비_20261218.pdf",
    })
  })

  it("결과 키가 허용 목록 12개와 정확히 일치한다", () => {
    const result = toStatement(makeRecord(), NOW, EXP_SEC)
    expect(Object.keys(result ?? {}).sort()).toEqual([...ALLOWED_KEYS].sort())
  })

  it("노출 금지 필드의 값이 결과 어디에도 없다", () => {
    const json = JSON.stringify(toStatement(makeRecord(), NOW, EXP_SEC))

    for (const secret of [
      "내부 메모 원문",
      "내부 반려 사유 원문",
      "https://example.com/evidence/secret.pdf",
      "43589e5a-e306-8126-b958-ea825723a0b9",
      "2026-12-18T05:00:00.000Z",
    ]) {
      expect(json).not.toContain(secret)
    }
  })

  it.each([
    ["마스킹 형식", "신한 ***-9876", "신한 ***-9876"],
    ["마스킹 아님", "국민 123-456-789012", "(가려짐)"],
    ["빈 값", "", ""],
  ])("계좌 %s → %s", (_label, account, expected) => {
    const result = toStatement(makeRecord({ account }), NOW, EXP_SEC)

    expect(result?.account).toBe(expected)
    expect(JSON.stringify(result)).not.toContain("accountMaskWarning")
  })

  it("비마스킹 계좌 원문은 결과에 남지 않는다", () => {
    const json = JSON.stringify(toStatement(makeRecord({ account: "국민 123-456-789012" }), NOW, EXP_SEC))
    expect(json).not.toContain("789012")
  })

  it("금액·예정일·처리일·분류가 비어 있으면 null을 유지한다", () => {
    const result = toStatement(
      makeRecord({ amount: null, dueDate: null, processedDate: null, category: null }),
      NOW,
      EXP_SEC,
    )

    expect(result).toMatchObject({ amount: null, dueDate: null, paidDate: null, category: null })
    expect(result?.fileName).toBe("지급내역서_웹사이트_유지보수_용역비.pdf")
  })

  it("issuedAt: UTC 15:00 → 다음 날 KST 00:00", () => {
    const result = toStatement(makeRecord(), new Date("2026-12-19T15:00:00Z"), EXP_SEC)
    expect(result?.issuedAt).toBe("2026-12-20 00:00")
  })

  it("expiresAt: 만료 시각을 KST 날짜로 (UTC 15:00 이후는 다음 날)", () => {
    const result = toStatement(makeRecord(), NOW, Date.UTC(2027, 0, 18, 15, 0, 0) / 1000)
    expect(result?.expiresAt).toBe("2027-01-19")
  })
})

describe("buildStatementFileName", () => {
  it("지급내역서_<제목>_<처리일>.pdf", () => {
    expect(buildStatementFileName("12월 디자인 외주 정산", "2026-12-18")).toBe(
      "지급내역서_12월_디자인_외주_정산_20261218.pdf",
    )
  })

  it("제목의 금지 문자를 제거한다", () => {
    expect(buildStatementFileName('A/B: "정산"?', "2026-12-18")).toBe("지급내역서_AB_정산_20261218.pdf")
  })

  it("제목은 최대 50자로 자른다", () => {
    const title = "가".repeat(60)
    expect(buildStatementFileName(title, "2026-12-18")).toBe(`지급내역서_${"가".repeat(50)}_20261218.pdf`)
  })

  it.each([
    ["빈 제목", ""],
    ["금지 문자만", "///"],
  ])("%s → 지급내역서_<처리일>.pdf", (_label, title) => {
    expect(buildStatementFileName(title, "2026-12-18")).toBe("지급내역서_20261218.pdf")
  })

  it("처리일이 없으면 날짜 부분을 생략한다", () => {
    expect(buildStatementFileName("행사 대관료", null)).toBe("지급내역서_행사_대관료.pdf")
  })

  it("제목·처리일이 모두 비면 지급내역서.pdf", () => {
    expect(buildStatementFileName("", null)).toBe("지급내역서.pdf")
  })
})

describe("buildStatementAsciiFileName", () => {
  it("statement-<YYYYMMDD>.pdf", () => {
    expect(buildStatementAsciiFileName("2026-12-18")).toBe("statement-20261218.pdf")
  })

  it("처리일이 없으면 statement.pdf", () => {
    expect(buildStatementAsciiFileName(null)).toBe("statement.pdf")
  })
})
