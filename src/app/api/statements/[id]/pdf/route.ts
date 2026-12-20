import type { NextRequest } from "next/server"

import { apiError } from "@/lib/api/response"
import { buildAttachmentDisposition } from "@/lib/http/content-disposition"
import { toNotionHttpError } from "@/lib/notion/errors"
import { getStatement, type StatementResult } from "@/lib/statements/data"
import { renderStatementPdf } from "@/lib/statements/pdf/render"
import { buildStatementAsciiFileName } from "@/lib/statements/view"

// 지급 내역서 PDF 다운로드: GET /api/statements/[id]/pdf?t=<토큰> (F015)
// - 로그인 불필요: 공개 내역서 페이지(T117)와 같은 서명 토큰·getStatement로 검증 (세션을 보지 않음)
// - GET: 요청자 브라우저의 일반 링크·download로 동작해야 하므로. 토큰이 쿼리에 있어 응답은 저장 금지
// - 실패 원인(토큰 위조·만료·t 누락·없는 건·지급완료 아님)은 같은 404 본문 하나로 (원인 비공개)
// - runtime은 기본값 nodejs라 지정하지 않는다 (Next 16 route segment config, T102 결정)

const STATEMENT_NOT_FOUND_MESSAGE = "내역서를 찾을 수 없습니다."
const STATEMENT_UNAVAILABLE_MESSAGE = "내역서를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."
const PDF_RENDER_FAILED_MESSAGE = "PDF를 만들지 못했습니다. 잠시 후 다시 시도해 주세요."

// 공개 응답 공통 헤더 (오류 응답에도 붙여 저장·색인·Referer 전달을 막는다)
// - next.config.ts headers()는 /statements/* 페이지만 덮으므로, 토큰이 쿼리에 있는 PDF 주소에도 같은 정책을 직접 건다
const PUBLIC_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
} as const

function withPublicHeaders(response: Response) {
  for (const [key, value] of Object.entries(PUBLIC_HEADERS)) response.headers.set(key, value)
  return response
}

const notFound = () => withPublicHeaders(apiError(STATEMENT_NOT_FOUND_MESSAGE, 404))

export async function GET(request: NextRequest, { params }: RouteContext<"/api/statements/[id]/pdf">) {
  const { id } = await params
  const token = request.nextUrl.searchParams.get("t")
  if (!token) return notFound()

  let result: StatementResult
  try {
    result = await getStatement(id, token, new Date())
  } catch (error) {
    const { status } = toNotionHttpError(error)
    // 없는 건 계열은 다른 실패와 같은 본문으로
    if (status === 404) return notFound()
    // 공개 라우트라 "Notion 연결을 확인해 주세요." 같은 내부 상태 문구 대신 고정 안내 (T124 리뷰)
    return withPublicHeaders(apiError(STATEMENT_UNAVAILABLE_MESSAGE, status === 503 ? 503 : 502))
  }
  if (result.kind === "not-found") return notFound()

  const { statement } = result
  let buffer: Buffer
  try {
    buffer = await renderStatementPdf(statement)
  } catch (error) {
    // 원문 메시지는 응답·로그에 남기지 않고 오류 이름만 기록
    console.error("[statements] PDF 생성 실패", error instanceof Error ? error.name : typeof error)
    return withPublicHeaders(apiError(PDF_RENDER_FAILED_MESSAGE, 500))
  }

  return new Response(new Uint8Array(buffer), {
    headers: {
      ...PUBLIC_HEADERS,
      "Content-Type": "application/pdf",
      "Content-Length": String(buffer.length),
      "Content-Disposition": buildAttachmentDisposition(
        statement.fileName,
        buildStatementAsciiFileName(statement.paidDate),
      ),
    },
  })
}
