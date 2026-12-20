import type { PageObjectResponse } from "@notionhq/client"
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest"

import {
  readDate,
  readNotionUrl,
  toPaymentRecord,
  toStatusCode,
  toStatusUpdateProperties,
} from "@/lib/notion/payment-mapper"

// server-only는 react-server 조건이 없는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

type PageProperties = PageObjectResponse["properties"]
type PropertyValue = PageProperties[string]
type RichTextItem = Extract<PropertyValue, { type: "rich_text" }>["rich_text"][number]

const PAGE_ID = "2f6a1c3e-8b4d-4e2a-9c1f-000000000001"
const LAST_EDITED = "2026-11-15T03:21:00.000Z"
const ACCOUNT = "국민 ***-1234"

// ---- 픽스처 빌더 (SDK 타입 그대로, any 없이) ----

function text(content: string): RichTextItem {
  return {
    type: "text",
    text: { content, link: null },
    plain_text: content,
    href: null,
    annotations: {
      bold: false,
      italic: false,
      strikethrough: false,
      underline: false,
      code: false,
      color: "default",
    },
  }
}

const prop = {
  title: (...parts: string[]): PropertyValue => ({ id: "title", type: "title", title: parts.map(text) }),
  richText: (...parts: string[]): PropertyValue => ({ id: "rt", type: "rich_text", rich_text: parts.map(text) }),
  number: (value: number | null): PropertyValue => ({ id: "num", type: "number", number: value }),
  date: (start: string | null): PropertyValue => ({
    id: "date",
    type: "date",
    date: start === null ? null : { start, end: null, time_zone: null },
  }),
  status: (name: string | null): PropertyValue => ({
    id: "status",
    type: "status",
    status: name === null ? null : { id: "s", name, color: "default" },
  }),
  select: (name: string | null): PropertyValue => ({
    id: "select",
    type: "select",
    select: name === null ? null : { id: "c", name, color: "default" },
  }),
  url: (value: string | null): PropertyValue => ({ id: "url", type: "url", url: value }),
}

function baseProperties(): PageProperties {
  return {
    제목: prop.title("9월 ", "저작권 정산금"),
    요청자: prop.richText("김요청"),
    수령처: prop.richText("한빛", "출판"),
    계좌: prop.richText(ACCOUNT),
    금액: prop.number(2_300_000),
    "지급 예정일": prop.date("2026-11-20"),
    상태: prop.status("승인"),
    분류: prop.select("정산금"),
    증빙: prop.url("https://example.com/evidence.pdf"),
    "반려 사유": prop.richText(),
    처리일: prop.date("2026-11-14"),
    메모: prop.richText("월말 일괄 지급"),
  }
}

function makePage(overrides: Partial<PageProperties> = {}, omit: string[] = []): PageObjectResponse {
  const properties: PageProperties = { ...baseProperties() }
  for (const [name, value] of Object.entries(overrides)) {
    if (value) properties[name] = value
  }
  for (const name of omit) delete properties[name]

  return {
    object: "page",
    id: PAGE_ID,
    created_time: "2026-11-01T00:00:00.000Z",
    last_edited_time: LAST_EDITED,
    in_trash: false,
    archived: false,
    is_archived: false,
    is_locked: false,
    url: "https://www.notion.so/page",
    public_url: null,
    parent: { type: "page_id", page_id: "parent" },
    properties,
    icon: null,
    cover: null,
    created_by: { id: "user", object: "user" },
    last_edited_by: { id: "user", object: "user" },
  }
}

let warnSpy: MockInstance<typeof console.warn>

beforeEach(() => {
  warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
})

afterEach(() => {
  warnSpy.mockRestore()
})

function warnMessages(): string[] {
  return warnSpy.mock.calls.map((args) => args.map(String).join(" "))
}

// ---- 테스트 ----

describe("toPaymentRecord: 정상", () => {
  it("12개 속성과 lastEditedTime을 변환하고 경고를 남기지 않는다", () => {
    expect(toPaymentRecord(makePage())).toEqual({
      id: PAGE_ID,
      title: "9월 저작권 정산금",
      requester: "김요청",
      payee: "한빛출판",
      account: ACCOUNT,
      amount: 2_300_000,
      dueDate: "2026-11-20",
      status: "approved",
      category: "정산금",
      evidenceUrl: "https://example.com/evidence.pdf",
      rejectReason: "",
      processedDate: "2026-11-14",
      memo: "월말 일괄 지급",
      lastEditedTime: LAST_EDITED,
      notionUrl: "https://www.notion.so/page",
    })
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it("rich_text 여러 조각을 순서대로 결합한다", () => {
    const record = toPaymentRecord(makePage({ 메모: prop.richText("첫째, ", "둘째, ", "셋째") }))
    expect(record.memo).toBe("첫째, 둘째, 셋째")
  })

  it.each([
    ["요청", "requested"],
    ["승인", "approved"],
    ["지급완료", "paid"],
    ["반려", "rejected"],
  ] as const)("상태 옵션 %s → %s", (name, code) => {
    expect(toPaymentRecord(makePage({ 상태: prop.status(name) })).status).toBe(code)
  })
})

describe("toPaymentRecord: 속성 누락·빈 값", () => {
  it("메모 속성 자체가 없으면 빈 문자열 + 경고 1회", () => {
    const record = toPaymentRecord(makePage({}, ["메모"]))
    expect(record.memo).toBe("")
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(warnMessages()[0]).toContain("속성 없음: 메모")
  })

  it("빈 값은 null·빈 문자열로 변환하고 경고하지 않는다", () => {
    const record = toPaymentRecord(
      makePage({
        금액: prop.number(null),
        "지급 예정일": prop.date(null),
        분류: prop.select(null),
        증빙: prop.url(null),
        처리일: prop.date(null),
        요청자: prop.richText(),
      }),
    )
    expect(record).toMatchObject({
      amount: null,
      dueDate: null,
      category: null,
      evidenceUrl: null,
      processedDate: null,
      requester: "",
    })
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it("증빙이 빈 문자열이면 null", () => {
    expect(toPaymentRecord(makePage({ 증빙: prop.url("") })).evidenceUrl).toBeNull()
  })
})

describe("toPaymentRecord: 예상 밖 타입", () => {
  it("금액이 rich_text로 오면 null + 타입 불일치 경고", () => {
    const record = toPaymentRecord(makePage({ 금액: prop.richText("2300000") }))
    expect(record.amount).toBeNull()
    expect(warnMessages()).toEqual([expect.stringContaining("속성 타입 불일치: 금액")])
  })

  it("제목이 rich_text로 오면 빈 문자열 + 경고", () => {
    expect(toPaymentRecord(makePage({ 제목: prop.richText("x") })).title).toBe("")
    expect(warnMessages()[0]).toContain("속성 타입 불일치: 제목")
  })

  it("금액이 소수면 반올림하고 경고한다", () => {
    expect(toPaymentRecord(makePage({ 금액: prop.number(1234.6) })).amount).toBe(1235)
    expect(warnMessages()[0]).toContain("정수가 아니어서 반올림: 금액")
  })
})

describe("toPaymentRecord: 알 수 없는 옵션", () => {
  it('상태 "보류" → unknown + 경고 1회', () => {
    const record = toPaymentRecord(makePage({ 상태: prop.status("보류") }))
    expect(record.status).toBe("unknown")
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(warnMessages()[0]).toContain("알 수 없는 상태 옵션: 상태")
  })

  it("상태가 비어 있어도 unknown", () => {
    expect(toPaymentRecord(makePage({ 상태: prop.status(null) })).status).toBe("unknown")
  })

  it('분류 "기부금"은 옵션 밖이어도 원문 유지, 경고 없음', () => {
    expect(toPaymentRecord(makePage({ 분류: prop.select("기부금") })).category).toBe("기부금")
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it("toStatusCode는 앞뒤 공백이 있는 이름도 일치로 보지 않는다", () => {
    expect(toStatusCode(" 승인", PAGE_ID)).toBe("unknown")
  })
})

describe("readDate", () => {
  const read = (start: string) => readDate(makePage({ "지급 예정일": prop.date(start) }), "지급 예정일")

  it("날짜만 있는 값은 그대로", () => {
    expect(read("2026-11-15")).toBe("2026-11-15")
  })

  it("+09:00 시각은 KST 날짜 그대로", () => {
    expect(read("2026-11-15T23:30:00.000+09:00")).toBe("2026-11-15")
  })

  it("UTC 시각은 KST로 바꾼 날짜 (UTC 15:30 = KST 다음날 00:30)", () => {
    expect(read("2026-11-15T15:30:00.000Z")).toBe("2026-11-16")
  })

  it("다른 시간대 오프셋도 KST 날짜로 바꾼다 (-05:00 11:00 = KST 다음날 01:00)", () => {
    expect(read("2026-11-15T11:00:00.000-05:00")).toBe("2026-11-16")
  })

  it("오프셋 없는 시각(time_zone 지정)은 앞 10자리", () => {
    expect(read("2026-11-15T23:30:00.000")).toBe("2026-11-15")
  })

  it("존재하지 않는 날짜는 null + 경고", () => {
    expect(read("2026-02-30")).toBeNull()
    expect(warnMessages()[0]).toContain("날짜 형식 오류: 지급 예정일")
  })
})

describe("경고 로그 보안", () => {
  it("계좌가 예상 밖 타입이어도 로그에 계좌 값이 담기지 않는다", () => {
    toPaymentRecord(
      makePage({
        계좌: prop.title(ACCOUNT),
        금액: prop.richText("2300000"),
        상태: prop.status("보류"),
      }),
    )
    const logs = warnMessages().join("\n")
    expect(warnSpy).toHaveBeenCalledTimes(3)
    expect(logs).not.toContain(ACCOUNT)
    expect(logs).not.toContain("1234")
    expect(logs).not.toContain("2300000")
    expect(logs).not.toContain("보류")
  })
})

describe("toStatusUpdateProperties", () => {
  it("승인: 상태 옵션 이름과 처리일만 담는다", () => {
    expect(toStatusUpdateProperties({ status: "approved", processedDate: "2026-11-16" })).toEqual({
      상태: { status: { name: "승인" } },
      처리일: { date: { start: "2026-11-16" } },
    })
  })

  it("지급완료: 옵션 이름 지급완료", () => {
    expect(toStatusUpdateProperties({ status: "paid", processedDate: "2026-11-16" })).toMatchObject({
      상태: { status: { name: "지급완료" } },
    })
  })

  it("반려: 반려 사유를 trim한 rich_text 항목 1개로 담는다", () => {
    expect(
      toStatusUpdateProperties({
        status: "rejected",
        processedDate: "2026-11-16",
        rejectReason: "  증빙 누락  ",
      }),
    ).toEqual({
      상태: { status: { name: "반려" } },
      처리일: { date: { start: "2026-11-16" } },
      "반려 사유": { rich_text: [{ text: { content: "증빙 누락" } }] },
    })
  })

  it("반려 사유가 빈 문자열이면 비우는 페이로드([])", () => {
    expect(
      toStatusUpdateProperties({ status: "rejected", processedDate: "2026-11-16", rejectReason: "   " }),
    ).toMatchObject({ "반려 사유": { rich_text: [] } })
  })

  it("2000자 반려 사유도 항목 1개로 담는다", () => {
    const reason = "가".repeat(2000)
    const properties = toStatusUpdateProperties({
      status: "rejected",
      processedDate: "2026-11-16",
      rejectReason: reason,
    })
    expect(properties["반려 사유"]).toEqual({ rich_text: [{ text: { content: reason } }] })
  })
})

describe("readNotionUrl (F016)", () => {
  it.each<[string, string, string | null]>([
    ["https 주소는 그대로", "https://app.notion.com/p/43589e5ae306816a95f0d630b8d30bc2", "https://app.notion.com/p/43589e5ae306816a95f0d630b8d30bc2"],
    ["http는 null", "http://www.notion.so/page", null],
    ["javascript:는 null", "javascript:alert(1)", null],
    ["빈 문자열은 null", "", null],
    ["주소 형식이 아니면 null", "not a url", null],
  ])("%s", (_, url, expected) => {
    expect(readNotionUrl({ url })).toBe(expected)
  })

  it("toPaymentRecord가 페이지 url을 notionUrl로 담는다 (public_url은 쓰지 않음)", () => {
    const page = { ...makePage(), url: "http://insecure.example/page", public_url: "https://public.notion.site/page" }
    expect(toPaymentRecord(page).notionUrl).toBeNull()
  })
})
