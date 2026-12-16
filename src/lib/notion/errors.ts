import "server-only"

import {
  APIErrorCode,
  ClientErrorCode,
  isHTTPResponseError,
  isNotionClientError,
} from "@notionhq/client"

import { apiError } from "@/lib/api/response"

// 클라이언트에 돌려줄 HTTP 상태와 한국어 메시지
export type HttpErrorInfo = { status: number; message: string }

// 사용자에게 보여줄 고정 메시지. 원문 오류 메시지(토큰·ID가 섞일 수 있음)는 절대 쓰지 않는다
export const NOTION_ERROR_MESSAGES = {
  notFound: "지급 요청을 찾을 수 없습니다.",
  rateLimited: "요청이 많아 잠시 후 다시 시도해 주세요.",
  connection: "Notion 연결을 확인해 주세요.",
  conflict: "다른 곳에서 수정됨",
  failed: "Notion 조회에 실패했습니다.",
} as const

/**
 * 도메인 오류의 확장 포인트 (T058의 ConflictError·TransitionError·NotFoundError가 상속).
 * message는 사용자에게 그대로 노출되므로 토큰·ID 없이 고정 문구로만 만든다.
 */
export abstract class HttpMappedError extends Error {
  abstract readonly status: number
}

const NOTION_CONNECTION_HINT = "통합 공유와 NOTION_TOKEN을 확인하세요"

// 코드·상태만 기록한다 (원문 메시지·본문·헤더에는 토큰·ID가 섞일 수 있어 남기지 않음)
function logNotionError(code: string, status: number | undefined) {
  if (code === APIErrorCode.Unauthorized || code === APIErrorCode.RestrictedResource) {
    console.error("[notion]", code, status, NOTION_CONNECTION_HINT)
    return
  }
  console.error("[notion]", code, status)
}

// Notion 오류 코드 → 응답. 목록에 없는 코드는 상태값(5xx 등)과 관계없이 502
function mapNotionCode(code: string): HttpErrorInfo {
  switch (code) {
    case APIErrorCode.ObjectNotFound:
    // 잘못된 ID 형식(validation_error)·경로 문자 오류도 "없는 지급 요청"으로 안내
    case APIErrorCode.ValidationError:
    case ClientErrorCode.InvalidPathParameter:
      return { status: 404, message: NOTION_ERROR_MESSAGES.notFound }
    case APIErrorCode.RateLimited:
      return { status: 503, message: NOTION_ERROR_MESSAGES.rateLimited }
    // 통합 공유 누락·토큰 오류는 사용자 잘못이 아니므로 502
    case APIErrorCode.Unauthorized:
    case APIErrorCode.RestrictedResource:
      return { status: 502, message: NOTION_ERROR_MESSAGES.connection }
    // Notion 내부 트랜잭션 충돌. 앱의 lastEditedTime 충돌(T058)과 같은 안내를 쓴다
    case APIErrorCode.ConflictError:
      return { status: 409, message: NOTION_ERROR_MESSAGES.conflict }
    default:
      return { status: 502, message: NOTION_ERROR_MESSAGES.failed }
  }
}

/** 임의의 오류를 안전한 `{ status, message }`로 바꾼다 (Route Handler의 catch에서 사용) */
export function toNotionHttpError(error: unknown): HttpErrorInfo {
  if (error instanceof HttpMappedError) {
    return { status: error.status, message: error.message }
  }

  if (isNotionClientError(error)) {
    // SDK enum에 없는 코드(bad_gateway 등)는 UnknownHTTPResponseError(response_error)로 오며 502로 처리
    const status = isHTTPResponseError(error) ? error.status : undefined
    logNotionError(error.code, status)
    return mapNotionCode(error.code)
  }

  // Notion과 무관한 오류: 이름만 기록 (메시지는 남기지 않음)
  const name = error instanceof Error ? error.name : typeof error
  console.error("[notion]", "unexpected", name)
  return { status: 502, message: NOTION_ERROR_MESSAGES.failed }
}

/** `toNotionHttpError` 결과를 그대로 JSON 오류 응답으로 만든다 */
export function notionErrorResponse(error: unknown) {
  const { status, message } = toNotionHttpError(error)
  return apiError(message, status)
}
