import { describe, expect, it } from "vitest"

import {
  CSV_COLUMNS,
  escapeCsvCell,
  toPaymentsCsv,
  toPaymentsCsvHeader,
  toPaymentsCsvRow,
} from "@/lib/payments/csv"
import { isOverdue } from "@/lib/payments/rules"
import type { PaymentListRecord, PaymentStatusOrUnknown } from "@/lib/payments/types"

const TODAY = "2026-12-21"

const HEADER = "제목,요청자,수령처,금액,지급 예정일,분류,상태,처리일,연체 여부"

const base: PaymentListRecord = {
  id: "page-1",
  title: "11월 정산금",
  requester: "김요청",
  payee: "샘플상사",
  amount: 1_500_000,
  dueDate: "2026-12-20",
  status: "approved",
  category: "정산금",
  processedDate: "2026-12-10",
  lastEditedTime: "2026-12-14T01:23:00.000Z",
}

/** 데이터 행 하나의 셀 문자열 (끝 CRLF 제거) */
function rowOf(record: PaymentListRecord): string {
  return toPaymentsCsvRow(record, TODAY).replace(/\r\n$/, "")
}

describe("toPaymentsCsv 형식", () => {
  it("빈 목록은 BOM + 머리글 + CRLF", () => {
    expect(toPaymentsCsv([], TODAY)).toBe(`\uFEFF${HEADER}\r\n`)
  })

  it("머리글은 9열 순서 고정", () => {
    expect(CSV_COLUMNS.map((column) => column.label)).toEqual([
      "제목",
      "요청자",
      "수령처",
      "금액",
      "지급 예정일",
      "분류",
      "상태",
      "처리일",
      "연체 여부",
    ])
    expect(toPaymentsCsvHeader()).toBe(`${HEADER}\r\n`)
  })

  it("행마다 CRLF로 끝나고 입력 순서를 유지한다", () => {
    const second = { ...base, id: "page-2", title: "두 번째" }
    const csv = toPaymentsCsv([base, second], TODAY)

    expect(csv.startsWith("\uFEFF")).toBe(true)
    expect(csv.endsWith("\r\n")).toBe(true)
    expect(csv.split("\r\n")).toEqual([
      `\uFEFF${HEADER}`,
      "11월 정산금,김요청,샘플상사,1500000,2026-12-20,정산금,승인,2026-12-10,예",
      "두 번째,김요청,샘플상사,1500000,2026-12-20,정산금,승인,2026-12-10,예",
      "",
    ])
  })

  it("빈 값(null)은 빈 칸", () => {
    expect(rowOf({ ...base, amount: null, dueDate: null, category: null, processedDate: null })).toBe(
      "11월 정산금,김요청,샘플상사,,,,승인,,",
    )
  })
})

describe("escapeCsvCell 이스케이프", () => {
  it.each([
    ["일반 문자열", "샘플", "샘플"],
    ["쉼표", "a,b", '"a,b"'],
    ["따옴표", 'a,"b"', '"a,""b"""'],
    ["따옴표만", 'say "hi"', '"say ""hi"""'],
    ["LF", "줄1\n줄2", '"줄1\n줄2"'],
    ["CRLF", "줄1\r\n줄2", '"줄1\r\n줄2"'],
    ["앞뒤 공백 유지", "  공백  ", "  공백  "],
    ["빈 문자열", "", ""],
  ])("%s", (_name, input, expected) => {
    expect(escapeCsvCell(input)).toBe(expected)
  })
})

describe("escapeCsvCell 수식 주입 방지", () => {
  it.each([
    ["=", "=SUM(A1)", "'=SUM(A1)"],
    ["+", "+82", "'+82"],
    ["-", "-1+2", "'-1+2"],
    ["@", "@cmd", "'@cmd"],
    ["탭", "\tx", "'\tx"],
    ["CR", "\rx", "\"'\rx\""],
    ["LF", "\nx", "\"'\nx\""],
    ["전각 ＝", "＝1+1", "'＝1+1"],
    ["전각 ＋", "＋1", "'＋1"],
    ["전각 －", "－1", "'－1"],
    ["전각 ＠", "＠x", "'＠x"],
    ["접두 후 따옴표 감싸기", "=a,b", "\"'=a,b\""],
    ["접두 후 내부 따옴표", '=HYPERLINK("x")', "\"'=HYPERLINK(\"\"x\"\")\""],
  ])("%s 시작은 ' 접두", (_name, input, expected) => {
    expect(escapeCsvCell(input)).toBe(expected)
  })

  it.each([["a=b"], ["1+1"], ["메일@example.com"], ["'이미 따옴표"]])("중간의 특수 문자는 그대로: %s", (input) => {
    expect(escapeCsvCell(input)).toBe(input)
  })

  it("제목 셀에도 적용된다", () => {
    expect(rowOf({ ...base, title: "=SUM(A1)" }).startsWith("'=SUM(A1),")).toBe(true)
  })
})

describe("escapeCsvCell 숫자·null", () => {
  it.each([
    [0, "0"],
    [-100, "-100"],
    [9_007_199_254_740_991, "9007199254740991"],
    [1_500_000, "1500000"],
  ])("숫자 %d는 그대로(접두 없음)", (input, expected) => {
    expect(escapeCsvCell(input)).toBe(expected)
  })

  it("null은 빈 칸", () => {
    expect(escapeCsvCell(null)).toBe("")
  })

  it("음수 금액도 행에서 숫자로 유지", () => {
    expect(rowOf({ ...base, amount: -100 })).toContain(",-100,")
  })
})

describe("상태 라벨·연체 여부", () => {
  it.each<[PaymentStatusOrUnknown, string]>([
    ["requested", "요청"],
    ["approved", "승인"],
    ["paid", "지급완료"],
    ["rejected", "반려"],
    ["unknown", "알 수 없음"],
  ])("%s → %s", (status, label) => {
    expect(rowOf({ ...base, status }).split(",")[6]).toBe(label)
  })

  it.each<[string, PaymentListRecord]>([
    ["예정일 지난 승인 건", { ...base, status: "approved", dueDate: "2026-12-20" }],
    ["예정일 지난 요청 건", { ...base, status: "requested", dueDate: "2026-12-01" }],
    ["오늘 예정 건", { ...base, status: "requested", dueDate: TODAY }],
    ["지난 지급완료 건", { ...base, status: "paid", dueDate: "2026-12-01" }],
    ["지난 반려 건", { ...base, status: "rejected", dueDate: "2026-12-01" }],
    ["예정일 빈 건", { ...base, dueDate: null }],
  ])("%s: isOverdue 결과와 일치", (_name, record) => {
    const cell = rowOf(record).split(",").at(-1)
    expect(cell).toBe(isOverdue(record, TODAY) ? "예" : "")
  })
})

describe("민감 필드 제외", () => {
  it("입력에 계좌·메모 등이 섞여 있어도 출력에 없다", () => {
    const leaked = {
      ...base,
      account: "국민 123-456-7890",
      memo: "비밀 메모",
      rejectReason: "비밀 사유",
      evidenceUrl: "https://example.com/secret",
      notionUrl: "https://www.notion.so/secret",
    } as PaymentListRecord
    const csv = toPaymentsCsv([leaked], TODAY)

    for (const secret of ["123-456-7890", "비밀 메모", "비밀 사유", "secret"]) {
      expect(csv).not.toContain(secret)
    }
    expect(csv).not.toContain(leaked.id)
    expect(csv).not.toContain(leaked.lastEditedTime)
  })
})

describe("한글 보존", () => {
  it("NFD 입력을 정규화하지 않고 그대로 둔다", () => {
    const nfd = "정산".normalize("NFD")
    expect(rowOf({ ...base, title: nfd }).startsWith(`${nfd},`)).toBe(true)
  })
})
