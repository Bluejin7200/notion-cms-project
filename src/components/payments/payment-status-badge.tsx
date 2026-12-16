import type { VariantProps } from "class-variance-authority"

import { Badge, type badgeVariants } from "@/components/ui/badge"
import { PAYMENT_STATUS_LABELS, type PaymentStatusOrUnknown } from "@/lib/payments/types"

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>

// 상태 → 배지 색 약속표 (이 Record 한 곳에서만 정의, 화면마다 색을 따로 지정하지 않음)
// 결정 2026-12-08: 지급완료는 success, 연체(OverdueBadge)는 warning으로 반려(destructive)와 구분
const STATUS_BADGE_VARIANTS: Record<PaymentStatusOrUnknown, BadgeVariant> = {
  requested: "outline",
  approved: "default",
  paid: "success",
  rejected: "destructive",
  unknown: "secondary",
}

// 지급 요청 상태 배지 (Notion 옵션 이름이 다르면 "알 수 없음")
export function PaymentStatusBadge({ status }: { status: PaymentStatusOrUnknown }) {
  return <Badge variant={STATUS_BADGE_VARIANTS[status]}>{PAYMENT_STATUS_LABELS[status]}</Badge>
}
