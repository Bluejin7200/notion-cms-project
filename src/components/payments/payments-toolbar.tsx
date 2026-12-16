"use client"

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { RefreshCw, Search } from "lucide-react"
import { toast } from "sonner"
import { useDebounceCallback } from "usehooks-ts"

import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { usePaymentsParams } from "@/hooks/use-payments-params"
import { refreshPayments } from "@/lib/api/payments"
import { PAYMENTS_QUERY_MAX_LENGTH } from "@/lib/validations/payments-query"
import { PAYMENT_STATUS_LABELS, PAYMENT_STATUSES, type PaymentStatus } from "@/lib/payments/types"
import { cn } from "@/lib/utils"

const ALL = "all"
const OVERDUE_SWITCH_ID = "payments-overdue-only"

const statusOptions = [
  { label: "전체 상태", value: ALL },
  ...PAYMENT_STATUSES.map((status) => ({ label: PAYMENT_STATUS_LABELS[status], value: status })),
]

function isPaymentStatus(value: string): value is PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(value)
}

// 지급 요청 목록 툴바: 검색(디바운스)·상태 필터·연체만 토글·새로고침
// 조건을 바꾸면 page는 null(= 1, URL에서 제거)로 초기화
export function PaymentsToolbar() {
  const queryClient = useQueryClient()
  const [{ q, status, overdue }, setParams] = usePaymentsParams()
  const [isRefreshing, setIsRefreshing] = useState(false)

  // 입력은 즉시 반영하고, URL(조회 조건) 갱신은 300ms 디바운스
  const [search, setSearch] = useState(q)
  // 링크 이동 등으로 URL의 q가 밖에서 바뀌면 입력값도 맞춘다 (렌더 중 상태 조정 패턴)
  const [syncedQ, setSyncedQ] = useState(q)
  if (q !== syncedQ) {
    setSyncedQ(q)
    if (q !== search.trim()) setSearch(q)
  }

  const updateQuery = useDebounceCallback((value: string) => {
    void setParams({ q: value || null, page: null })
  }, 300)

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
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <InputGroup className="sm:max-w-xs">
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          placeholder="제목·수령처·요청자 검색"
          aria-label="지급 요청 검색"
          maxLength={PAYMENTS_QUERY_MAX_LENGTH}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            updateQuery(event.target.value.trim())
          }}
        />
      </InputGroup>
      <Select
        items={statusOptions}
        value={status ?? ALL}
        onValueChange={(value) => {
          void setParams({ status: value && isPaymentStatus(value) ? value : null, page: null })
        }}
      >
        <SelectTrigger className="w-full sm:w-36" aria-label="상태 필터">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {statusOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2">
        <Switch
          id={OVERDUE_SWITCH_ID}
          checked={overdue}
          onCheckedChange={(checked) => {
            // false는 기본값이라 URL에서 overdue가 제거됨 (API는 overdue=false를 거부)
            void setParams({ overdue: checked, page: null })
          }}
        />
        <Label htmlFor={OVERDUE_SWITCH_ID}>연체만</Label>
      </div>
      <Button
        variant="outline"
        className="sm:ml-auto"
        disabled={isRefreshing}
        onClick={() => void handleRefresh()}
      >
        <RefreshCw data-icon="inline-start" className={cn(isRefreshing && "animate-spin")} />
        새로고침
      </Button>
    </div>
  )
}
