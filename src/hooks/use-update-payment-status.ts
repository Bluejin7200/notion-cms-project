"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import {
  getStatusUpdateErrorMessage,
  paymentsKeys,
  STATUS_UPDATE_SUCCESS_MESSAGES,
  updatePaymentStatus,
} from "@/lib/api/payments"
import type { PaymentStatusRequest } from "@/lib/validations/payment-status"

/**
 * 지급 요청 상태 변경 mutation (PRD F003·F009, 사용자 여정 5).
 * - 성공: 상세 쿼리를 응답으로 바로 교체 → 목록·요약은 무효화해 다음 조회 때 최신 값 (서버 캐시는 API가 이미 만료)
 * - 실패: 원인별 토스트 후 상세를 다시 조회 (409 "다른 곳에서 수정됨"이면 최신 lastEditedTime으로 갱신)
 * - 처리 중 버튼 비활성화는 호출 쪽에서 isPending으로
 * - 확인창처럼 완료를 기다려야 하면 mutateAsync (실패 시 reject되므로 호출 쪽에서 catch. 토스트는 이 훅이 처리)
 */
export function useUpdatePaymentStatus(id: string) {
  const queryClient = useQueryClient()
  const detailKey = paymentsKeys.detail(id)

  const mutation = useMutation({
    mutationFn: (body: PaymentStatusRequest) => updatePaymentStatus(id, body),
    onSuccess: async (detail, body) => {
      // 진행 중인 상세 재조회(창 포커스 등)가 처리 전 값으로 덮어쓰지 않게 먼저 취소
      await queryClient.cancelQueries({ queryKey: detailKey })
      queryClient.setQueryData(detailKey, detail)
      toast.success(STATUS_UPDATE_SUCCESS_MESSAGES[body.action])
      // 기다리지 않음: 화면에 없는 목록·요약은 stale 표시만 되고, 떠 있으면 백그라운드 재조회
      void queryClient.invalidateQueries({ queryKey: paymentsKeys.lists })
      void queryClient.invalidateQueries({ queryKey: paymentsKeys.summary })
    },
    onError: (error) => {
      const { message, refetch } = getStatusUpdateErrorMessage(error)
      toast.error(message)
      if (refetch) void queryClient.invalidateQueries({ queryKey: detailKey })
    },
  })

  return { mutate: mutation.mutate, mutateAsync: mutation.mutateAsync, isPending: mutation.isPending }
}
