"use client"

import { useState } from "react"
import { Info } from "lucide-react"

import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { RejectDialog } from "@/components/payments/reject-dialog"
import { Button } from "@/components/ui/button"
import { useUpdatePaymentStatus } from "@/hooks/use-update-payment-status"
import { formatCurrency } from "@/lib/format"
import {
  getAllowedActions,
  getNextStatus,
  PAYMENT_ACTION_LABELS,
  type PaymentAction,
} from "@/lib/payments/transitions"
import { PAYMENT_STATUS_LABELS, type PaymentDetail } from "@/lib/payments/types"

// 확인창으로 처리하는 동작 (반려는 사유 입력이 필요해 RejectDialog로 처리)
type ConfirmAction = Exclude<PaymentAction, "reject">

const CONFIRM_TITLES: Record<ConfirmAction, string> = {
  approve: "이 지급 요청을 승인할까요?",
  pay: "이 지급 요청을 지급완료로 처리할까요?",
}

const FINAL_NOTICE = "처리가 끝난 건입니다. 정정은 Notion에서 직접 수정하세요."
const UNKNOWN_NOTICE = "상태 값을 알 수 없어 처리할 수 없습니다. Notion의 상태 옵션을 확인하세요."

function isConfirmAction(action: PaymentAction): action is ConfirmAction {
  return action !== "reject"
}

// 확인창 본문: 무엇을 처리하는지 금액·수령처로 다시 보여준다
function describeConfirm(detail: PaymentDetail, action: ConfirmAction) {
  const amount = detail.amount === null ? "금액 없음" : formatCurrency(detail.amount)
  const payee = detail.payee || "수령처 없음"
  return `${payee} · ${amount} — 처리 후 상태가 "${PAYMENT_STATUS_LABELS[getNextStatus(action)]}"(으)로 바뀌고 처리일이 오늘로 기록됩니다.`
}

/**
 * 상세의 상태 처리 영역 (PRD F003·F004).
 * - 현재 상태에 허용된 버튼만 노출 (서버도 같은 규칙으로 다시 거부하므로 숨김은 안내 목적)
 * - 처리 요청에는 화면이 본 시점의 lastEditedTime을 실어 다른 곳에서 먼저 수정됐으면 409로 거부되게 한다
 * - 처리 중에는 모든 처리 버튼 비활성화
 */
export function PaymentActions({ detail }: { detail: PaymentDetail }) {
  const { mutateAsync, isPending } = useUpdatePaymentStatus(detail.id)
  const [rejectOpen, setRejectOpen] = useState(false)
  const allowed = getAllowedActions(detail.status)
  const confirmActions = allowed.filter(isConfirmAction)
  const canReject = allowed.includes("reject")

  if (allowed.length === 0) {
    return (
      <p className="flex items-start gap-2 rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        {detail.status === "unknown" ? UNKNOWN_NOTICE : FINAL_NOTICE}
      </p>
    )
  }

  const handleConfirm = async (action: ConfirmAction) => {
    try {
      await mutateAsync({ action, lastEditedTime: detail.lastEditedTime })
    } catch {
      // 실패 안내(토스트)와 상세 재조회는 훅이 처리. 확인창은 닫고 최신 상태로 다시 판단하게 한다
    }
  }

  // 반려는 실패를 그대로 전파해 다이얼로그가 입력 내용을 유지한 채 열려 있게 한다
  const handleReject = (reason: string) =>
    mutateAsync({ action: "reject", reason, lastEditedTime: detail.lastEditedTime })

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end" aria-label="처리" role="group">
      {canReject && (
        <>
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            disabled={isPending}
            onClick={() => setRejectOpen(true)}
          >
            {PAYMENT_ACTION_LABELS.reject}
          </Button>
          <RejectDialog
            detail={detail}
            open={rejectOpen}
            onOpenChange={setRejectOpen}
            isPending={isPending}
            onReject={handleReject}
          />
        </>
      )}
      {confirmActions.map((action) => (
        <ConfirmDialog
          key={action}
          trigger={
            <Button type="button" className="w-full sm:w-auto" disabled={isPending}>
              {PAYMENT_ACTION_LABELS[action]}
            </Button>
          }
          title={CONFIRM_TITLES[action]}
          description={describeConfirm(detail, action)}
          confirmLabel={PAYMENT_ACTION_LABELS[action]}
          onConfirm={() => handleConfirm(action)}
        />
      ))}
    </div>
  )
}
