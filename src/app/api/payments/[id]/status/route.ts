import { NextResponse, type NextRequest } from "next/server"

import { apiError, parseBody } from "@/lib/api/response"
import { getSession } from "@/lib/auth/get-session"
import { notionErrorResponse } from "@/lib/notion/errors"
import { expirePaymentsCache } from "@/lib/payments/cache"
import type { PaymentDetail } from "@/lib/payments/types"
import { updatePaymentStatus } from "@/lib/payments/update-status"
import { paymentStatusRequestSchema } from "@/lib/validations/payment-status"

// 지급 요청 상태 변경: POST /api/payments/[id]/status (PRD F003·F004·F009)
// - proxy.ts matcher에 /api가 없으므로 쓰기 경로도 여기서 직접 세션을 확인한다
// - 전이 규칙·수정 충돌 검사는 서비스(updatePaymentStatus)가 서버에서 수행 (화면 버튼 숨김에 의존하지 않음)
// - 응답: 200 갱신된 상세 / 400 입력 / 401 / 404 없음 / 409 다른 곳에서 수정됨 / 422 전이 불가 / 502·503 Notion
// - 성공 시에만 목록·집계 캐시를 즉시 만료한다. 실패 시에는 Notion 값이 바뀌지 않았으므로 만료하지 않음
// - POST만 정의 → 다른 메서드는 Next가 405로 응답
export async function POST(request: NextRequest, { params }: RouteContext<"/api/payments/[id]/status">) {
  if (!(await getSession())) return apiError("로그인이 필요합니다.", 401)

  const { data, error } = await parseBody(request, paymentStatusRequestSchema)
  if (error !== null) return apiError(error, 400)

  const { id } = await params
  let detail: PaymentDetail
  try {
    detail = await updatePaymentStatus({ ...data, id }, new Date())
  } catch (error) {
    return notionErrorResponse(error)
  }

  try {
    expirePaymentsCache()
  } catch (error) {
    // Notion 쓰기는 이미 성공했으므로 200을 유지한다 (목록·집계는 최대 60초 뒤 반영, 클라이언트 쿼리 무효화는 별도)
    console.error("[payments] 캐시 만료 실패", error instanceof Error ? error.name : typeof error)
  }

  return NextResponse.json<PaymentDetail>(detail)
}
