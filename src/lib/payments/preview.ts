// 대시보드 연체·임박 미리보기 계산 (공용 순수 함수, F019)
// 요약 API(T145)가 목록·요약과 같은 스냅샷으로 호출한다. 입력 배열은 변경하지 않는다

import { comparePayments } from "@/lib/payments/query"
import { isOverdue, isUpcoming } from "@/lib/payments/rules"
import {
  type IsoDate,
  PAYMENTS_PREVIEW_LIMIT,
  type PaymentListRecord,
  type PaymentPreviewItem,
  type PaymentPreviewList,
  type PaymentsPreview,
} from "@/lib/payments/types"

export { PAYMENTS_PREVIEW_LIMIT }

/** 미리보기에 필요한 필드만 골라 담는다 (허용 목록 방식: 레코드에 필드가 늘어도 응답에 새지 않음) */
function toPreviewItem(record: PaymentListRecord, today: IsoDate): PaymentPreviewItem {
  return {
    id: record.id,
    title: record.title,
    payee: record.payee,
    amount: record.amount,
    dueDate: record.dueDate,
    status: record.status,
    isOverdue: isOverdue(record, today),
  }
}

function toPreviewList(records: PaymentListRecord[], today: IsoDate, limit: number): PaymentPreviewList {
  return {
    items: records
      .sort(comparePayments)
      .slice(0, limit)
      .map((record) => toPreviewItem(record, today)),
    total: records.length,
  }
}

/**
 * 연체 건·임박 건(오늘 포함 7일)을 각각 지급 예정일 빠른 순 상위 limit건 + 전체 건수로 묶는다
 * 연체와 임박은 겹치지 않으므로 한 번 순회하며 나눠 담는다
 */
export function buildPaymentsPreview(
  records: readonly PaymentListRecord[],
  today: IsoDate,
  { limit = PAYMENTS_PREVIEW_LIMIT }: { limit?: number } = {},
): PaymentsPreview {
  const overdue: PaymentListRecord[] = []
  const upcoming: PaymentListRecord[] = []

  for (const record of records) {
    if (isOverdue(record, today)) overdue.push(record)
    else if (isUpcoming(record, today)) upcoming.push(record)
  }

  // 위 배열은 새로 만든 것이라 sort로 원본 순서가 바뀌지 않는다
  return {
    overdue: toPreviewList(overdue, today, limit),
    upcoming: toPreviewList(upcoming, today, limit),
  }
}
