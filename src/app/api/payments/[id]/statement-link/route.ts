import { NextResponse, type NextRequest } from "next/server"

import { apiError } from "@/lib/api/response"
import { getSession } from "@/lib/auth/get-session"
import { notionErrorResponse } from "@/lib/notion/errors"
import { findPaymentRecord } from "@/lib/payments/data"
import type { PaymentRecord } from "@/lib/payments/types"
import { buildStatementPath, createStatementToken } from "@/lib/statements/token"
import { STATEMENT_NOT_PAID_MESSAGE, type StatementLinkResponse } from "@/lib/statements/types"

// 지급 내역서 링크 발급: POST /api/payments/[id]/statement-link (F014)
// - proxy.ts matcher에 /api가 없으므로 여기서 직접 세션을 확인한다
// - 발급 시점에 Notion을 재조회해 지급완료 건만 발급한다 (열람·PDF 시점에도 다시 확인)
// - 새 토큰을 만드는 동작이라 GET이 아닌 POST (캐시·프리페치 대상이 되지 않게)
// - Notion에 쓰지 않으므로 캐시 만료는 하지 않는다
// - 응답: { path, expiresAt } — 절대 주소는 클라이언트가 window.location.origin으로 조합

export async function POST(_request: NextRequest, { params }: RouteContext<"/api/payments/[id]/statement-link">) {
  if (!(await getSession())) return apiError("로그인이 필요합니다.", 401)

  const { id } = await params
  let record: PaymentRecord | null
  try {
    record = await findPaymentRecord(id)
  } catch (error) {
    return notionErrorResponse(error)
  }
  if (!record) return apiError("지급 요청을 찾을 수 없습니다.", 404)
  if (record.status !== "paid") return apiError(STATEMENT_NOT_PAID_MESSAGE, 422)

  // 토큰의 id는 Notion이 돌려준 페이지 id(하이픈 포함 정규 형식)로 고정
  const { token, expiresAt } = createStatementToken(record.id)

  return NextResponse.json<StatementLinkResponse>({ path: buildStatementPath(record.id, token), expiresAt })
}
