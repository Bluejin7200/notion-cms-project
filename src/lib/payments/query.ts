// 지급 요청 목록 조회: 검색 → 상태 → 연체만 → 7일 내 → 분류 → 정렬 → 페이징 (순수 함수, F001·F007·F017·F019)
// 서버가 전체 레코드를 받은 뒤 호출한다. 입력 배열은 변경하지 않는다
// 필터·정렬(filterPayments)은 목록·CSV(T132)·임박 조건(T143)이 함께 쓴다

import { isOverdue, isUpcoming } from "@/lib/payments/rules"
import type { IsoDate, PaymentListRecord, PaymentsResponse } from "@/lib/payments/types"
import { toListItem } from "@/lib/payments/views"
import type { PaymentsFilter, PaymentsQuery } from "@/lib/validations/payments-query"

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

/** 검색·상태·연체만·7일 내·분류 필터를 적용하고 정렬한 새 배열 (페이지 무관, 입력 배열은 그대로) */
export function filterPayments(
  { q, status, overdue, upcoming, category }: PaymentsFilter,
  records: readonly PaymentListRecord[],
  today: IsoDate,
): PaymentListRecord[] {
  const keyword = normalizeSearchText(q.trim())

  const filtered = records.filter((record) => {
    if (keyword && !matchesKeyword(record, keyword)) return false
    // 상태 필터가 있으면 unknown 건은 자연히 제외된다
    if (status && record.status !== status) return false
    if (overdue && !isOverdue(record, today)) return false
    // 연체와 임박은 겹치지 않으므로 둘 다 켜면 빈 결과
    if (upcoming && !isUpcoming(record, today)) return false
    // 옵션 밖 분류 값·빈 분류는 분류를 고르면 제외된다
    if (category && record.category !== category) return false
    return true
  })

  // filter가 새 배열을 만들므로 원본 순서는 바뀌지 않는다
  return filtered.sort(comparePayments)
}

/** 필터 결과 금액 합 (금액이 빈 건은 0) */
export function sumAmount(records: readonly PaymentListRecord[]): number {
  return records.reduce((sum, record) => sum + (record.amount ?? 0), 0)
}

export function queryPayments(
  { page, pageSize, ...filter }: PaymentsQuery,
  records: readonly PaymentListRecord[],
  today: IsoDate,
): PaymentsResponse {
  const sorted = filterPayments(filter, records, today)
  const start = (page - 1) * pageSize

  return {
    items: sorted.slice(start, start + pageSize).map((record) => toListItem(record, today)),
    total: sorted.length,
    totalAmount: sumAmount(sorted),
    page,
    pageSize,
  }
}
