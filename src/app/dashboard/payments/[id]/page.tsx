import type { Metadata } from "next"

import { PaymentDetail } from "@/components/payments/payment-detail"

export const metadata: Metadata = {
  title: "지급 요청 상세",
}

// Next 16: params는 Promise (ROADMAP 진행 메모 T002)
// 데이터는 클라이언트에서 조회 → 상태 처리(T064) 후 같은 쿼리를 즉시 갱신하고, 없는 건은 상세 안에서 안내
export default async function PaymentDetailPage({ params }: PageProps<"/dashboard/payments/[id]">) {
  const { id } = await params
  return <PaymentDetail id={id} />
}
