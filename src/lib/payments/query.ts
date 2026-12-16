// 지급 요청 목록 조회: 검색 → 상태 → 연체만 → 정렬 → 페이징 (순수 함수, F001·F007)
// 서버가 전체 레코드를 받은 뒤 호출한다. 입력 배열은 변경하지 않는다

import { isOverdue } from "@/lib/payments/rules"
import type { IsoDate, PaymentListRecord, PaymentsResponse } from "@/lib/payments/types"
import { toListItem } from "@/lib/payments/views"
import type { PaymentsQuery } from "@/lib/validations/payments-query"

/** 검색 비교용 정규화: NFC(macOS 등에서 분해된 한글 대응) + 소문자 */
export function normalizeSearchText(value: string): string {
  return value.normalize("NFC").toLowerCase()
}

/** 제목·수령처·요청자 중 하나라도 검색어를 포함하는지 (keyword는 정규화된 값) */
function matchesKeyword(record: PaymentListRecord, keyword: string): boolean {
  return [record.title, record.payee, record.requester].some((field) =>
    normalizeSearchText(field).includes(keyword),
  )
}

/** 지급 예정일 오름차순, 빈 예정일은 맨 뒤, 동률은 제목 → id 순 */
export function comparePayments(a: PaymentListRecord, b: PaymentListRecord): number {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1
    if (b.dueDate === null) return -1
    return a.dueDate < b.dueDate ? -1 : 1
  }

  const byTitle = a.title.localeCompare(b.title, "ko")
  if (byTitle !== 0) return byTitle

  if (a.id === b.id) return 0
  return a.id < b.id ? -1 : 1
}

export function queryPayments(
  { q, status, overdue, page, pageSize }: PaymentsQuery,
  records: readonly PaymentListRecord[],
  today: IsoDate,
): PaymentsResponse {
  const keyword = normalizeSearchText(q.trim())

  const filtered = records.filter((record) => {
    if (keyword && !matchesKeyword(record, keyword)) return false
    // 상태 필터가 있으면 unknown 건은 자연히 제외된다
    if (status && record.status !== status) return false
    if (overdue && !isOverdue(record, today)) return false
    return true
  })

  // filter가 새 배열을 만들므로 원본 순서는 바뀌지 않는다
  const sorted = filtered.sort(comparePayments)
  const start = (page - 1) * pageSize

  return {
    items: sorted.slice(start, start + pageSize).map((record) => toListItem(record, today)),
    total: sorted.length,
    page,
    pageSize,
  }
}
