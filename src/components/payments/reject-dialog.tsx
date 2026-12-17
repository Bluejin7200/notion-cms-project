"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"

import { ResponsiveDialog } from "@/components/common/responsive-dialog"
import { FormTextarea } from "@/components/form/form-textarea"
import { Button } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { formatCurrency } from "@/lib/format"
import type { PaymentDetail } from "@/lib/payments/types"
import {
  REJECT_REASON_MAX_LENGTH,
  rejectReasonFormSchema,
  type RejectReasonFormValues,
} from "@/lib/validations/payment-status"

type RejectDialogProps = {
  detail: PaymentDetail
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 처리 중 여부 (PaymentActions의 mutation과 공유해 다른 처리 버튼도 함께 비활성화) */
  isPending: boolean
  /** 반려 요청. 실패하면 reject되어 다이얼로그가 열린 채 유지된다 (토스트는 mutation 훅 담당) */
  onReject: (reason: string) => Promise<unknown>
}

/**
 * 반려 사유 입력 다이얼로그 (PRD F003·F004). 데스크톱은 Dialog, 모바일은 하단 Drawer.
 * - 서버와 같은 스키마로 검증: 앞뒤 공백 제거 후 1~2000자 (공백만·초과면 요청 없이 오류 표시)
 * - 입력란에 maxLength를 두지 않음: 붙여넣기로 잘려 사유가 몰래 바뀌는 것보다 오류로 알리는 편이 안전
 * - 성공 시 닫고 폼 초기화, 실패 시 입력 내용을 유지한 채 열어 둠 (다시 시도할 수 있게)
 */
export function RejectDialog({ detail, open, onOpenChange, isPending, onReject }: RejectDialogProps) {
  const form = useForm<RejectReasonFormValues>({
    resolver: zodResolver(rejectReasonFormSchema),
    defaultValues: { reason: "" },
  })
  const reason = useWatch({ control: form.control, name: "reason" })
  const length = reason.trim().length

  const handleOpenChange = (nextOpen: boolean) => {
    // 처리 중에는 닫지 않음 (결과를 확인하기 전에 사라지지 않게)
    if (isPending) return
    if (!nextOpen) form.reset()
    onOpenChange(nextOpen)
  }

  const onSubmit = async ({ reason: trimmed }: RejectReasonFormValues) => {
    try {
      await onReject(trimmed)
      form.reset()
      onOpenChange(false)
    } catch {
      // 실패 안내·상세 재조회는 mutation 훅이 처리. 입력 내용은 유지
    }
  }

  const amount = detail.amount === null ? "금액 없음" : formatCurrency(detail.amount)

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="이 지급 요청을 반려할까요?"
      description={`${detail.payee || "수령처 없음"} · ${amount} — 반려는 최종 상태라 되돌릴 수 없습니다. 재요청은 Notion에서 새 요청으로 등록하세요.`}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <FormTextarea
            control={form.control}
            name="reason"
            label="반려 사유"
            placeholder="반려 사유를 입력하세요."
            rows={4}
            // 내용만큼 자라는 입력란이 버튼을 화면 밖으로 밀어내지 않도록 높이 상한 + 내부 스크롤
            className="max-h-48 overflow-y-auto"
            description={`${length} / ${REJECT_REASON_MAX_LENGTH}자 (앞뒤 공백 제외)`}
            disabled={isPending}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => handleOpenChange(false)}
            >
              취소
            </Button>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending && <Spinner data-icon="inline-start" />}
              반려
            </Button>
          </div>
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  )
}
