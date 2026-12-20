import { existsSync } from "node:fs"

import { describe, expect, it, vi } from "vitest"

import { PDF_FONT_FILES, splitWordForLineBreak } from "@/lib/statements/pdf/fonts"
import { renderSamplePdf } from "@/lib/statements/pdf/render"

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
