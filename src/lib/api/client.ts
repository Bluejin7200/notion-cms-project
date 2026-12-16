import type { ApiError } from "@/lib/api/response"

const DEFAULT_ERROR_MESSAGE = "요청을 처리하지 못했습니다."

/**
 * API 요청 실패 오류. HTTP 상태 코드를 함께 담아 409(수정 충돌)·404(없는 건) 등을 구분한다.
 * Error를 상속하므로 `error.message`만 쓰는 기존 호출부와 호환된다.
 */
export class ApiRequestError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiRequestError"
    this.status = status
  }
}

/** unknown 오류가 ApiRequestError인지 판별 */
export function isApiRequestError(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError
}

/** 세션 만료·미인증(401) 오류인지 판별 → 재시도 대신 로그인 안내에 사용 */
export function isUnauthorizedError(error: unknown): boolean {
  return isApiRequestError(error) && error.status === 401
}

// 클라이언트용 fetch 래퍼: JSON 요청/응답 처리, 실패 시 서버 메시지와 상태 코드로 ApiRequestError 발생
export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  })

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null
    throw new ApiRequestError(body?.message ?? DEFAULT_ERROR_MESSAGE, response.status)
  }

  return (await response.json()) as T
}

/** JSON 본문을 담은 POST 요청 */
export function apiPost<T>(url: string, body?: unknown) {
  return apiFetch<T>(url, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}
