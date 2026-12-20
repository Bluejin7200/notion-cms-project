import { describe, expect, it } from "vitest"

import { HIDDEN_ACCOUNT_TEXT } from "@/lib/payments/rules"
import type { PaymentRecord } from "@/lib/payments/types"
import { toDetail, toListItem, toListRecord } from "@/lib/payments/views"

const TODAY = "2026-12-14"

const record: PaymentRecord = {
  id: "page-1",
  title: "11월 정산금",
  requester: "김요청",
  payee: "샘플상사",
  account: "국민 ***-1234",
  amount: 1_500_000,
  dueDate: "2026-12-13",
  status: "approved",
  category: "정산금",
  evidenceUrl: "https://example.com/evidence.pdf",
  rejectReason: "",
  processedDate: "2026-12-10",
  memo: "샘플 메모",
  lastEditedTime: "2026-12-14T01:23:00.000Z",
  notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
}

describe("toListRecord", () => {
  it("목록·집계 필드만 담고 계좌·증빙·메모·반려 사유를 뺀다", () => {
    expect(toListRecord({ ...record, rejectReason: "사유" })).toEqual({
      id: "page-1",
      title: "11월 정산금",
      requester: "김요청",
      payee: "샘플상사",
      amount: 1_500_000,
      dueDate: "2026-12-13",
      status: "approved",
      category: "정산금",
      processedDate: "2026-12-10",
      lastEditedTime: "2026-12-14T01:23:00.000Z",
    })
  })

  it("예상 밖 키가 섞여도 캐시 레코드로 새지 않는다", () => {
    const withExtra = { ...record, secret: "노출 금지" } as PaymentRecord
    expect(Object.keys(toListRecord(withExtra))).not.toContain("secret")
  })

  it("목록 행 변환 결과가 전체 레코드를 넘겼을 때와 같다", () => {
    expect(toListItem(toListRecord(record), TODAY)).toEqual(toListItem(record, TODAY))
  })
})

describe("toListItem", () => {
  it("계좌·증빙·메모·반려 사유 키를 포함하지 않는다", () => {
    // 전체 레코드(민감 필드 포함)를 그대로 넘겨도 목록 행에는 담기지 않아야 한다
    const withReason: PaymentRecord = { ...record, rejectReason: "사유" }
    const keys = Object.keys(toListItem(withReason, TODAY))
    for (const key of ["account", "evidenceUrl", "evidence", "memo", "rejectReason", "accountMaskWarning"]) {
      expect(keys).not.toContain(key)
    }
  })

  it("목록 필드를 그대로 담고 연체를 계산한다", () => {
    expect(toListItem(record, TODAY)).toEqual({
      id: "page-1",
      title: "11월 정산금",
      requester: "김요청",
      payee: "샘플상사",
      amount: 1_500_000,
      dueDate: "2026-12-13",
      status: "approved",
      category: "정산금",
      processedDate: "2026-12-10",
      lastEditedTime: "2026-12-14T01:23:00.000Z",
      isOverdue: true,
    })
  })

  it("연체 규칙을 따른다 (예정일 오늘·지급완료·빈 예정일은 연체 아님)", () => {
    expect(toListItem({ ...record, dueDate: TODAY }, TODAY).isOverdue).toBe(false)
    expect(toListItem({ ...record, status: "paid" }, TODAY).isOverdue).toBe(false)
    expect(toListItem({ ...record, dueDate: null }, TODAY).isOverdue).toBe(false)
  })

  it("레코드에 예상 밖 키가 섞여도 목록 행으로 새지 않는다", () => {
    const withExtra = { ...record, secret: "노출 금지" } as PaymentRecord
    expect(Object.keys(toListItem(withExtra, TODAY))).not.toContain("secret")
  })
})

describe("toDetail", () => {
  it("마스킹 계좌·증빙·연체를 반영하고 나머지 필드를 보존한다", () => {
    expect(toDetail(record, TODAY)).toEqual({
      id: "page-1",
      title: "11월 정산금",
      requester: "김요청",
      payee: "샘플상사",
      account: "국민 ***-1234",
      accountMaskWarning: false,
      amount: 1_500_000,
      dueDate: "2026-12-13",
      status: "approved",
      category: "정산금",
      evidence: { kind: "valid", url: "https://example.com/evidence.pdf" },
      rejectReason: "",
      processedDate: "2026-12-10",
      memo: "샘플 메모",
      lastEditedTime: "2026-12-14T01:23:00.000Z",
      notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
      isOverdue: true,
    })
  })

  it("마스킹 형식이 아닌 계좌는 가리고 경고한다", () => {
    const detail = toDetail({ ...record, account: "국민 123456789012" }, TODAY)
    expect(detail.account).toBe(HIDDEN_ACCOUNT_TEXT)
    expect(detail.accountMaskWarning).toBe(true)
    expect(JSON.stringify(detail)).not.toContain("123456789012")
  })

  it("원본 증빙 URL 키(evidenceUrl)는 응답에 없다", () => {
    expect(Object.keys(toDetail(record, TODAY))).not.toContain("evidenceUrl")
  })

  it.each([
    ["javascript:alert(1)", { kind: "invalid" }],
    [null, { kind: "none" }],
  ] as const)("증빙 %j → %j", (evidenceUrl, evidence) => {
    expect(toDetail({ ...record, evidenceUrl }, TODAY).evidence).toEqual(evidence)
  })

  it("반려 건은 반려 사유를 담고 연체가 아니다", () => {
    const detail = toDetail({ ...record, status: "rejected", rejectReason: "증빙 부족" }, TODAY)
    expect(detail.rejectReason).toBe("증빙 부족")
    expect(detail.isOverdue).toBe(false)
  })

  it("lastEditedTime을 그대로 보존한다 (동시 수정 감지용)", () => {
    expect(toDetail(record, TODAY).lastEditedTime).toBe(record.lastEditedTime)
  })
})

describe("notionUrl은 상세에만 (F016)", () => {
  it("toDetail은 notionUrl을 담고, 없으면 null", () => {
    expect(toDetail(record, TODAY).notionUrl).toBe(record.notionUrl)
    expect(toDetail({ ...record, notionUrl: null }, TODAY).notionUrl).toBeNull()
  })

  it("toListRecord·toListItem 결과에는 notionUrl 키가 없다 (캐시·목록·CSV 제외)", () => {
    const listRecord = toListRecord(record)
    expect(Object.keys(listRecord)).not.toContain("notionUrl")
    expect(Object.keys(toListItem(listRecord, TODAY))).not.toContain("notionUrl")
    // 목록 변환은 필드를 명시 선택하므로, 입력에 섞여 들어와도 빠진다
    expect(Object.keys(toListItem(record, TODAY))).not.toContain("notionUrl")
  })
})
