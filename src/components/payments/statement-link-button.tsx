"use client"

import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Info, Link2 } from "lucide-react"
import { toast } from "sonner"

import { ResponsiveDialog } from "@/components/common/responsive-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { paymentsKeys } from "@/lib/api/payments"
import {
  getStatementLinkErrorMessage,
  issueStatementLink,
  STATEMENT_LINK_MESSAGES,
  toStatementUrl,
} from "@/lib/api/statements"
import { toKstDateString } from "@/lib/date-kst"

const LINK_HELP = "링크는 30일간 유효하며, 받은 사람은 로그인 없이 볼 수 있습니다."

/**
 * 지급완료 상세의 "내역서 링크 복사" 버튼 (F014)
 * - 클릭할 때마다 새 링크를 발급한다 (이전 링크는 만료 전까지 그대로 유효, 폐기 기능 없음)
 * - 클립보드 복사가 막히면(권한 거부·비보안 컨텍스트) 대화상자에 링크를 보여 직접 복사하게 한다
 * - 지급완료 여부는 서버가 다시 확인하고, 422·404면 상세를 다시 조회한다
 */
export function StatementLinkButton({ paymentId }: { paymentId: string }) {
  const queryClient = useQueryClient()
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: () => issueStatementLink(paymentId),
    onSuccess: async ({ path, expiresAt }) => {
      const url = toStatementUrl(path, window.location.origin)
      try {
        await navigator.clipboard.writeText(url)
        toast.success(`${STATEMENT_LINK_MESSAGES.copied} (만료: ${toKstDateString(new Date(expiresAt))})`)
      } catch {
        setFallbackUrl(url)
      }
    },
    onError: (error) => {
      const { message, refetch } = getStatementLinkErrorMessage(error)
      toast.error(message)
      if (refetch) void queryClient.invalidateQueries({ queryKey: paymentsKeys.detail(paymentId) })
    },
  })

  return (
    <div className="flex items-center gap-1 sm:justify-end">
      <Button
        type="button"
        variant="outline"
        className="flex-1 sm:flex-none"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        <Link2 data-icon="inline-start" />
        {mutation.isPending ? "링크 만드는 중…" : "내역서 링크 복사"}
      </Button>
      <Tooltip>
        <TooltipTrigger render={<Button size="icon-sm" variant="ghost" aria-label="내역서 링크 안내" />}>
          <Info />
        </TooltipTrigger>
        <TooltipContent>{LINK_HELP}</TooltipContent>
      </Tooltip>

      <ResponsiveDialog
        open={fallbackUrl !== null}
        onOpenChange={(open) => {
          if (!open) setFallbackUrl(null)
        }}
        title="링크를 직접 복사해 주세요"
        description={`클립보드에 복사하지 못했습니다. 아래 링크를 선택해 복사하세요. ${LINK_HELP}`}
      >
        <Input
          readOnly
          aria-label="지급 내역서 링크"
          value={fallbackUrl ?? ""}
          onFocus={(event) => event.currentTarget.select()}
        />
      </ResponsiveDialog>
    </div>
  )
}
