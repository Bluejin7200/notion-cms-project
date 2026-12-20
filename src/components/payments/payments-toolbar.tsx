"use client"

import { useState } from "react"
import { Search } from "lucide-react"
import { useDebounceCallback } from "usehooks-ts"

import { PaymentsExportButton } from "@/components/payments/payments-export-button"
import { PaymentsRefreshButton } from "@/components/payments/payments-refresh-button"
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
import { PAYMENTS_QUERY_MAX_LENGTH } from "@/lib/validations/payments-query"
import {
  isPaymentCategory,
  PAYMENT_CATEGORIES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  type PaymentStatus,
} from "@/lib/payments/types"

const ALL = "all"
const OVERDUE_SWITCH_ID = "payments-overdue-only"
const UPCOMING_SWITCH_ID = "payments-upcoming-only"

const statusOptions = [
  { label: "전체 상태", value: ALL },
  ...PAYMENT_STATUSES.map((status) => ({ label: PAYMENT_STATUS_LABELS[status], value: status })),
]

const categoryOptions = [
  { label: "전체 분류", value: ALL },
  ...PAYMENT_CATEGORIES.map((category) => ({ label: category, value: category })),
]

function isPaymentStatus(value: string): value is PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(value)
}

// 지급 요청 목록 툴바: 검색(디바운스)·상태·분류 필터·연체만·7일 내 토글·CSV 내려받기·새로고침
// 조건을 바꾸면 page는 null(= 1, URL에서 제거)로 초기화
export function PaymentsToolbar() {
  const [{ q, status, overdue, upcoming, category }, setParams] = usePaymentsParams()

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
      <Select
        items={categoryOptions}
        value={category ?? ALL}
        onValueChange={(value) => {
          void setParams({ category: value && isPaymentCategory(value) ? value : null, page: null })
        }}
      >
        <SelectTrigger className="w-full sm:w-32" aria-label="분류 필터">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {categoryOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {/* 두 토글은 모바일에서도 한 줄에 */}
      <div className="flex shrink-0 items-center gap-4">
        <div className="flex shrink-0 items-center gap-2">
          <Switch
            id={OVERDUE_SWITCH_ID}
            checked={overdue}
            onCheckedChange={(checked) => {
              // false는 기본값이라 URL에서 overdue가 제거됨 (API는 overdue=false를 거부)
              void setParams({ overdue: checked, page: null })
            }}
          />
          <Label htmlFor={OVERDUE_SWITCH_ID} className="whitespace-nowrap">
            연체만
          </Label>
        </div>
        {/* 오늘 포함 7일 안에 지급 예정인 요청·승인 건 (F019). 연체만과 함께 켜면 결과는 빈 목록 */}
        <div className="flex shrink-0 items-center gap-2">
          <Switch
            id={UPCOMING_SWITCH_ID}
            checked={upcoming}
            onCheckedChange={(checked) => {
              // overdue와 같은 규칙: false는 URL에서 제거 (API는 upcoming=false를 거부)
              void setParams({ upcoming: checked, page: null })
            }}
          />
          <Label htmlFor={UPCOMING_SWITCH_ID} className="whitespace-nowrap">
            7일 내
          </Label>
        </div>
      </div>
      {/* 모바일에서도 두 버튼을 한 줄에 */}
      <div className="flex gap-2 sm:ml-auto">
        <PaymentsExportButton />
        <PaymentsRefreshButton />
      </div>
    </div>
  )
}
