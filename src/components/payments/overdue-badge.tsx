import { Clock } from "lucide-react"

import { Badge } from "@/components/ui/badge"

// 연체 배지: 색만으로 구분하지 않도록 아이콘과 "연체" 텍스트를 항상 함께 표시 (F007)
export function OverdueBadge() {
  return (
    <Badge variant="warning">
      <Clock data-icon="inline-start" aria-hidden />
      연체
    </Badge>
  )
}
