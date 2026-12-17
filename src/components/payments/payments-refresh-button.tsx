"use client"

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { RefreshCw } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { refreshPayments } from "@/lib/api/payments"
import { cn } from "@/lib/utils"

type PaymentsRefreshButtonProps = {
  className?: string
}

// 지급 요청 새로고침 (목록 툴바·대시보드 공용)
// 서버 캐시(60초)를 비운 뒤 목록·상세·요약 쿼리를 모두 다시 조회 → Notion에서 직접 고친 내용 즉시 반영
export function PaymentsRefreshButton({ className }: PaymentsRefreshButtonProps) {
  const queryClient = useQueryClient()
  const [isRefreshing, setIsRefreshing] = useState(false)

  async function handleRefresh() {
    setIsRefreshing(true)
    try {
      await refreshPayments(queryClient)
      toast.success("지급 요청을 새로 불러왔습니다.")
    } catch {
      toast.error("새로고침하지 못했습니다. 잠시 후 다시 시도해주세요.")
    } finally {
      setIsRefreshing(false)
    }
  }

  return (
    <Button
      variant="outline"
      className={className}
      disabled={isRefreshing}
      onClick={() => void handleRefresh()}
    >
      <RefreshCw data-icon="inline-start" className={cn(isRefreshing && "animate-spin")} />
      새로고침
    </Button>
  )
}
