import { apiPost, isApiRequestError } from "@/lib/api/client"
import { STATEMENT_NOT_PAID_MESSAGE, type StatementLinkResponse } from "@/lib/statements/types"

// 지급 내역서 링크 발급 호출 (클라이언트 공용, F014)

/** 내역서 링크 발급: POST /api/payments/[id]/statement-link */
export function issueStatementLink(id: string) {
  return apiPost<StatementLinkResponse>(`/api/payments/${encodeURIComponent(id)}/statement-link`)
}

/** 발급 API의 경로(/statements/...)를 현재 사이트 기준 절대 주소로 (origin 끝 "/" 중복 방지) */
export function toStatementUrl(path: string, origin: string) {
  return new URL(path, origin.endsWith("/") ? origin : `${origin}/`).toString()
}

export const STATEMENT_LINK_MESSAGES = {
  copied: "내역서 링크를 복사했습니다.",
  notPaid: STATEMENT_NOT_PAID_MESSAGE,
  notFound: "지급 요청을 찾을 수 없습니다.",
  unauthorized: "로그인이 만료되었습니다. 다시 로그인해 주세요.",
  fallback: "내역서 링크를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.",
} as const

/**
 * 발급 실패 → 토스트 문구와 상세 재조회 여부
 * - 422(지급완료 아님)·404는 상태가 바뀌었을 수 있으므로 상세를 다시 조회
 * - 그 외 서버 메시지(503 등)는 그대로, 네트워크 오류 등은 기본 문구
 */
export function getStatementLinkErrorMessage(error: unknown): { message: string; refetch: boolean } {
  if (!isApiRequestError(error)) return { message: STATEMENT_LINK_MESSAGES.fallback, refetch: false }

  switch (error.status) {
    case 422:
      return { message: STATEMENT_LINK_MESSAGES.notPaid, refetch: true }
    case 404:
      return { message: STATEMENT_LINK_MESSAGES.notFound, refetch: true }
    case 401:
      return { message: STATEMENT_LINK_MESSAGES.unauthorized, refetch: false }
    default:
      return { message: error.message || STATEMENT_LINK_MESSAGES.fallback, refetch: false }
  }
}
