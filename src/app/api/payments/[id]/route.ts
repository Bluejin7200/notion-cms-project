import { NextResponse, type NextRequest } from "next/server"

import { apiError } from "@/lib/api/response"
import { getSession } from "@/lib/auth/get-session"
import { toKstDateString } from "@/lib/date-kst"
import { notionErrorResponse } from "@/lib/notion/errors"
import { findPaymentRecord } from "@/lib/payments/data"
import type { PaymentDetail, PaymentRecord } from "@/lib/payments/types"
import { toDetail } from "@/lib/payments/views"

// 지급 요청 상세 조회: GET /api/payments/[id]
// - proxy.ts matcher에 /api가 없으므로 여기서 직접 세션을 확인한다
// - 상세는 캐시하지 않는다 (PRD 캐시·반영 정책). Route Handler는 기본적으로 캐시되지 않음
// - Next 16: 두 번째 인수의 params는 Promise (ROADMAP 진행 메모 T002)
// - Notion 오류는 notionErrorResponse로 404·409·502·503 + 고정 문구 응답 (잘못된 ID 형식도 404)
// - 응답은 toDetail을 거쳐 계좌 원문 대신 마스킹 값(또는 가림 처리)만 담는다 (F008)
export async function GET(_request: NextRequest, { params }: RouteContext<"/api/payments/[id]">) {
  if (!(await getSession())) return apiError("로그인이 필요합니다.", 401)

  const { id } = await params
  let record: PaymentRecord | null
  try {
    record = await findPaymentRecord(id)
  } catch (error) {
    return notionErrorResponse(error)
  }
  if (!record) return apiError("지급 요청을 찾을 수 없습니다.", 404)

  // 연체 판단은 서버에서 KST 기준으로 (운영 서버가 UTC여도 동일)
  const today = toKstDateString(new Date())

  return NextResponse.json<PaymentDetail>(toDetail(record, today))
}
