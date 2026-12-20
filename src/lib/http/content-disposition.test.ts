import { describe, expect, it } from "vitest"

import {
  buildAttachmentDisposition,
  encodeRfc5987Value,
  sanitizeFileName,
} from "@/lib/http/content-disposition"

describe("sanitizeFileName", () => {
  it("한글·영문·숫자는 그대로 둔다", () => {
    expect(sanitizeFileName("지급내역서_Web유지보수_20261218")).toBe("지급내역서_Web유지보수_20261218")
  })

  it.each(["/", "\\", ":", "*", "?", '"', "<", ">", "|"])("금지 문자 %s를 제거한다", (char) => {
    expect(sanitizeFileName(`a${char}b`)).toBe("ab")
  })

  it("제어문자·개행을 제거해 결과에 CR·LF가 없다 (헤더 주입 방지)", () => {
    const result = sanitizeFileName("a\r\nSet-Cookie: x\u0000b\u007fc\td")

    expect(result).not.toMatch(/[\r\n\u0000-\u001f\u007f]/)
    expect(result).toBe("aSet-Cookie_xbcd")
  })

  it("연속 공백은 _ 하나로, 앞뒤 _·.는 제거한다", () => {
    expect(sanitizeFileName("  웹   유지 보수  ")).toBe("웹_유지_보수")
    expect(sanitizeFileName("..__제목__..")).toBe("제목")
  })

  it.each([
    ["빈 문자열", ""],
    ["공백만", "   "],
    ["금지 문자만", '/\\:*?"<>|'],
    ["점·밑줄만", "._._"],
  ])("%s → 빈 문자열", (_label, name) => {
    expect(sanitizeFileName(name)).toBe("")
  })

  it("최대 길이: 정확히 같으면 그대로, 넘으면 자른다", () => {
    const fifty = "가".repeat(50)

    expect(sanitizeFileName(fifty, 50)).toBe(fifty)
    expect(sanitizeFileName(`${fifty}나`, 50)).toBe(fifty)
  })

  it("이모지가 경계에 걸려도 서로게이트 쌍을 반으로 자르지 않는다", () => {
    const result = sanitizeFileName("가나😀다", 3)

    expect(result).toBe("가나😀")
    expect(result).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/)
  })

  it("짝 없는 서로게이트는 U+FFFD로 바꿔 인코딩 오류가 나지 않게 한다", () => {
    const result = sanitizeFileName("가\uD800나")

    expect(result).toBe("가\uFFFD나")
    expect(() => encodeURIComponent(result)).not.toThrow()
  })

  it("자른 끝에 남은 _는 제거한다", () => {
    expect(sanitizeFileName("가나 다라", 3)).toBe("가나")
  })
})

describe("encodeRfc5987Value", () => {
  it.each([
    ["'", "%27"],
    ["(", "%28"],
    [")", "%29"],
    ["*", "%2A"],
    [" ", "%20"],
    ["%", "%25"],
  ])("%s → %s", (char, encoded) => {
    expect(encodeRfc5987Value(char)).toBe(encoded)
  })

  it("짝 없는 서로게이트가 있어도 예외 없이 U+FFFD로 인코딩", () => {
    expect(encodeRfc5987Value("가\uDC00")).toBe("%EA%B0%80%EF%BF%BD")
  })

  it("한글은 UTF-8 퍼센트 인코딩", () => {
    expect(encodeRfc5987Value("지급")).toBe("%EC%A7%80%EA%B8%89")
  })

  it("attr-char(영문·숫자·-._~ 등)는 그대로 둔다", () => {
    expect(encodeRfc5987Value("abc-123_X.pdf~!")).toBe("abc-123_X.pdf~!")
  })
})

describe("buildAttachmentDisposition", () => {
  it("ASCII 대체 이름과 UTF-8 이름을 함께 담는다", () => {
    const value = buildAttachmentDisposition("지급내역서_웹 유지보수_20261218.pdf", "statement-20261218.pdf")

    expect(value).toBe(
      "attachment; filename=\"statement-20261218.pdf\"; filename*=UTF-8''" +
        "%EC%A7%80%EA%B8%89%EB%82%B4%EC%97%AD%EC%84%9C_%EC%9B%B9%20%EC%9C%A0%EC%A7%80%EB%B3%B4%EC%88%98_20261218.pdf",
    )
  })

  it("ASCII 대체 이름의 따옴표·역슬래시·비ASCII·제어문자를 제거한다", () => {
    const value = buildAttachmentDisposition("a.csv", 'a"b\\c한\r\nd.csv')

    expect(value).toContain('filename="abcd.csv"')
    expect(value).not.toMatch(/[\r\n]/)
  })

  it("파일명에 짝 없는 서로게이트가 있어도 예외 없이 헤더를 만든다", () => {
    expect(() => buildAttachmentDisposition("지급\uD83D.pdf", "statement.pdf")).not.toThrow()
  })

  it("결과는 Headers에 넣어도 오류가 나지 않는다", () => {
    const value = buildAttachmentDisposition("지급요청_20261218.csv", "payments-20261218.csv")

    expect(() => new Headers({ "Content-Disposition": value })).not.toThrow()
  })
})
