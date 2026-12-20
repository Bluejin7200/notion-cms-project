import { existsSync } from "node:fs"

import { describe, expect, it, vi } from "vitest"

import { PDF_FONT_FILES, splitWordForLineBreak } from "@/lib/statements/pdf/fonts"
import { renderSamplePdf, renderStatementPdf } from "@/lib/statements/pdf/render"
import { toPdfTitle, toStatementRows } from "@/lib/statements/pdf/statement-document"
import type { PaymentStatement } from "@/lib/statements/types"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

describe("PDF 글꼴 파일", () => {
  it.each(Object.entries(PDF_FONT_FILES))("%s 글꼴 파일이 존재한다", (_weight, filePath) => {
    expect(existsSync(filePath)).toBe(true)
  })
})

describe("splitWordForLineBreak", () => {
  it("한글이 든 단어는 글자 단위로 나누고 하이픈을 붙이지 않는다", () => {
    expect(splitWordForLineBreak("지급완료")).toEqual([
      { string: "지", hyphen: null },
      { string: "급", hyphen: null },
      { string: "완", hyphen: null },
      { string: "료", hyphen: null },
    ])
  })

  it.each([
    ["1,234,567원", ["1,234,567", "원"]],
    ["2026-12-24일", ["2026-12-24", "일"]],
    ["프로젝트A2팀", ["프", "로", "젝", "트", "A2", "팀"]],
    ["(주)한빛", ["(", "주", ")", "한", "빛"]],
  ])("한글이 든 단어 %s는 한글만 글자 단위로, 숫자·영문·기호 구간은 묶어서 나눈다", (word, expected) => {
    expect(splitWordForLineBreak(word)).toEqual(expected.map((part) => ({ string: part, hyphen: null })))
  })

  it.each(["Hanbit", "₩1,234,567", "2026-12-24", "***-1234"])(
    "한글이 없는 단어 %s는 나누지 않는다",
    (word) => {
      expect(splitWordForLineBreak(word)).toEqual([word])
    },
  )
})

describe("renderSamplePdf", () => {
  it("PDF 버퍼를 만든다 (%PDF- 시작, 1KB 초과)", async () => {
    const buffer = await renderSamplePdf()

    expect(Buffer.isBuffer(buffer)).toBe(true)
    expect(buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-")
    expect(buffer.length).toBeGreaterThan(1024)
  })

  it("두 번 호출해도 글꼴 중복 등록 없이 같은 결과를 낸다", async () => {
    const first = await renderSamplePdf()
    const second = await renderSamplePdf()

    expect(second.subarray(0, 5).toString("latin1")).toBe("%PDF-")
    expect(second.length).toBe(first.length)
  })
})

const SAMPLE_STATEMENT: PaymentStatement = {
  title: "10월 디자인 외주 정산",
  requester: "김민수",
  payee: "Acme Studio",
  account: "국민 ***-1234",
  amount: 1_400_000,
  category: "정산금",
  dueDate: "2026-11-10",
  paidDate: "2026-11-10",
  issuedAt: "2026-12-20 22:30",
  expiresAt: "2027-01-19",
  statusLabel: "지급완료",
  fileName: "지급내역서_10월_디자인_외주_정산_20261110.pdf",
}

// 페이지 트리의 쪽수 (react-pdf는 객체 사전을 압축하지 않음)
function pageCount(buffer: Buffer) {
  const match = buffer.toString("latin1").match(/\/Type \/Pages[^>]*\/Count (\d+)/)
  return match ? Number(match[1]) : null
}

// PDF 리터럴 문자열의 이스케이프(\\n \\r \\t \\b \\f \\( \\) \\\\ \\ddd)를 풀어 바이트로
function unescapePdfLiteral(literal: string): Buffer {
  const map: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" }
  const text = literal.replace(/\\([0-7]{1,3}|[\s\S])/g, (_m, esc: string) =>
    /^[0-7]+$/.test(esc) ? String.fromCharCode(parseInt(esc, 8)) : (map[esc] ?? esc),
  )
  return Buffer.from(text, "latin1")
}

// 문서 정보 사전의 값 (간접 객체 참조를 따라가 UTF-16BE BOM 문자열을 해석)
function readInfoString(raw: string, key: string): string | null {
  const ref = raw.match(new RegExp(`/${key} (\\d+) 0 R`))
  if (!ref) return null
  const body = raw.match(new RegExp(`\\n${ref[1]} 0 obj\\n\\(([\\s\\S]*?)\\)\\nendobj`))
  if (!body) return null
  const bytes = unescapePdfLiteral(body[1])
  if (bytes[0] !== 0xfe || bytes[1] !== 0xff) return bytes.toString("latin1")
  // UTF-16BE → swap16 후 utf16le로 해석
  return Buffer.from(bytes.subarray(2)).swap16().toString("utf16le")
}

describe("toStatementRows", () => {
  it("화면과 같은 항목 8행 (상태 포함), 금액·날짜 표기", () => {
    expect(toStatementRows(SAMPLE_STATEMENT)).toEqual([
      ["요청자", "김민수"],
      ["수령처", "Acme Studio"],
      ["계좌", "국민 ***-1234"],
      ["금액", "₩1,400,000"],
      ["분류", "정산금"],
      ["지급 예정일", "2026. 11. 10."],
      ["지급일", "2026. 11. 10."],
      ["상태", "지급완료"],
    ])
  })

  it("null·빈 값은 -", () => {
    const rows = toStatementRows({
      ...SAMPLE_STATEMENT,
      requester: "",
      payee: "",
      account: "",
      amount: null,
      category: null,
      dueDate: null,
      paidDate: null,
    })
    expect(rows.slice(0, 7).map(([, value]) => value)).toEqual(["-", "-", "-", "-", "-", "-", "-"])
  })
})

describe("toPdfTitle", () => {
  it.each([
    ["지급내역서_제목_20261110.pdf", "지급내역서_제목_20261110"],
    ["지급내역서_제목.PDF", "지급내역서_제목"],
  ])("%s → %s", (fileName, expected) => {
    expect(toPdfTitle(fileName)).toBe(expected)
  })
})

describe("renderStatementPdf", () => {
  it("PDF 버퍼를 만든다 (%PDF- 시작, A4 1쪽)", async () => {
    const buffer = await renderStatementPdf(SAMPLE_STATEMENT)

    expect(buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-")
    expect(pageCount(buffer)).toBe(1)
  })

  it.each<[string, Partial<PaymentStatement>]>([
    [
      "선택 값이 모두 비어 있음",
      { title: "", requester: "", payee: "", account: "", amount: null, category: null, dueDate: null, paidDate: null },
    ],
    ["제목 200자", { title: "가".repeat(120) + "Long Title ".repeat(8) }],
    ["수령처 공백 없는 긴 한글", { payee: "주식회사".repeat(40) }],
    ["금액 0", { amount: 0 }],
    ["금액 999,999,999,999", { amount: 999_999_999_999 }],
    ["계좌 (가려짐)", { account: "(가려짐)" }],
    ["서브셋 밖 문자(한자·이모지)", { title: "支給 내역 🎉 확인", payee: "株式會社 😀" }],
  ])("%s → 오류 없이 1쪽", async (_label, overrides) => {
    const buffer = await renderStatementPdf({ ...SAMPLE_STATEMENT, ...overrides })

    expect(buffer.subarray(0, 5).toString("latin1")).toBe("%PDF-")
    expect(pageCount(buffer)).toBe(1)
  })

  it("입력에 없는 민감 문자열은 PDF 원문에 없다 (메모 필드가 타입에 없음을 확인하는 회귀)", async () => {
    const secret = "MEMO_SECRET_9f3a"
    // 타입 밖 필드를 억지로 넣어도 문서가 읽지 않는다
    const withExtra = { ...SAMPLE_STATEMENT, memo: secret, rejectReason: secret, evidenceUrl: `https://x/${secret}` }
    const buffer = await renderStatementPdf(withExtra)

    expect(buffer.toString("latin1")).not.toContain(secret)
  })

  it("문서 메타데이터: 제목은 파일명에서 확장자를 뺀 값, 작성자·만든 프로그램은 서비스명", async () => {
    const raw = (await renderStatementPdf(SAMPLE_STATEMENT)).toString("latin1")

    expect(readInfoString(raw, "Title")).toBe("지급내역서_10월_디자인_외주_정산_20261110")
    expect(readInfoString(raw, "Author")).toBe("지급 요청·승인 트래커")
    expect(readInfoString(raw, "Creator")).toBe("지급 요청·승인 트래커")
  })
})
