import "server-only"

import { toKstDateString } from "@/lib/date-kst"
import {
  PaymentConflictError,
  PaymentNotFoundError,
  PaymentTransitionError,
} from "@/lib/notion/errors"
import { toStatusUpdateProperties } from "@/lib/notion/payment-mapper"
import { getPaymentRecord, updatePaymentPage } from "@/lib/notion/payments-repository"
import { canTransition, getNextStatus } from "@/lib/payments/transitions"
import type { PaymentDetail } from "@/lib/payments/types"
import { toDetail } from "@/lib/payments/views"
import type { PaymentStatusRequest } from "@/lib/validations/payment-status"

export type UpdatePaymentStatusInput = PaymentStatusRequest & { id: string }

/**
 * 지급 요청 상태를 변경한다 (PRD F003·F004).
 * 순서: 재조회 → 수정 충돌 검사(409) → 전이 규칙 검사(422) → Notion 쓰기 1회 → 갱신된 상세 반환.
 * - 충돌 검사를 전이 검사보다 먼저 한다: 다른 곳에서 상태가 바뀌었다면 "처리 불가"보다 "다른 곳에서 수정됨"이 정확한 안내
 * - 재조회~쓰기 사이 경합과 last_edited_time 분 단위 정밀도로 같은 분 안의 수정을 못 거르는 위험은 PRD에서 수용
 * - 처리일은 now의 KST 날짜. 반려 사유는 반려일 때만 쓰고, 승인·지급완료는 기존 값을 건드리지 않는다
 * - Notion 오류는 그대로 전파한다 (Route Handler의 notionErrorResponse가 매핑)
 */
export async function updatePaymentStatus(
  input: UpdatePaymentStatusInput,
  now: Date,
): Promise<PaymentDetail> {
  const record = await getPaymentRecord(input.id)
  if (!record) {
    throw new PaymentNotFoundError()
  }

  if (record.lastEditedTime !== input.lastEditedTime) {
    throw new PaymentConflictError()
  }

  if (!canTransition(record.status, input.action)) {
    throw new PaymentTransitionError()
  }

  const today = toKstDateString(now)
  const properties = toStatusUpdateProperties({
    status: getNextStatus(input.action),
    processedDate: today,
    rejectReason: input.action === "reject" ? input.reason : undefined,
  })

  const updated = await updatePaymentPage(input.id, properties)
  if (!updated) {
    throw new PaymentNotFoundError()
  }

  return toDetail(updated, today)
}
