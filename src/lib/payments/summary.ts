// 대시보드 집계: 상태별 건수·이번 주/이번 달 지급 예정 금액·연체 (순수 함수, F005·F006·F007)
// - 주/월 합계는 요청·승인 건만, 범위 안 연체 건도 포함 → 연체 카드와 중복 집계 (사용자 확정)
// - 예정일이 빈 건은 합계·연체에서 제외하고 상태별 건수에만 포함 (사용자 확정)
// - 금액이 null이면 합계에 0으로 더한다

import { getKstMonthRange, getKstWeekRange, isDateInRange } from "@/lib/date-kst"
import { isOverdue } from "@/lib/payments/rules"
import type { IsoDate, PaymentListRecord, PaymentsSummary } from "@/lib/payments/types"

export function summarizePayments(records: readonly PaymentListRecord[], today: IsoDate): PaymentsSummary {
  const week = getKstWeekRange(today)
  const month = getKstMonthRange(today)

  const summary: PaymentsSummary = {
    counts: { requested: 0, approved: 0, paid: 0, rejected: 0 },
    unknownCount: 0,
    thisWeekAmount: 0,
    thisMonthAmount: 0,
    overdue: { count: 0, amount: 0 },
  }

  for (const record of records) {
    if (record.status === "unknown") {
      summary.unknownCount += 1
      continue
    }
    summary.counts[record.status] += 1

    // 합계·연체 대상: 미지급(요청·승인) + 예정일 있음
    const isPending = record.status === "requested" || record.status === "approved"
    if (!isPending || record.dueDate === null) continue

    const amount = record.amount ?? 0
    if (isDateInRange(record.dueDate, week)) summary.thisWeekAmount += amount
    if (isDateInRange(record.dueDate, month)) summary.thisMonthAmount += amount
    if (isOverdue(record, today)) {
      summary.overdue.count += 1
      summary.overdue.amount += amount
    }
  }

  return summary
}
