import { isServer, QueryClient } from "@tanstack/react-query"

import { isApiRequestError } from "@/lib/api/client"

/** 서버 오류·네트워크 오류일 때 최대 재시도 횟수 (TanStack Query 기본값과 같음) */
const MAX_RETRIES = 3

/**
 * 쿼리 재시도 여부.
 * 4xx(없는 건 404, 잘못된 조건 400, 로그인 만료 401 등)는 다시 해도 결과가 같으므로 바로 오류를 보여주고,
 * 5xx·네트워크 오류만 최대 3번 다시 시도한다. (결정 2026-12-16, T035)
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isApiRequestError(error) && error.status >= 400 && error.status < 500) return false
  return failureCount < MAX_RETRIES
}

// TanStack Query 권장 패턴: 서버는 요청마다 새로 만들고, 브라우저는 하나를 재사용
function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // SSR 직후 즉시 재요청하지 않도록 staleTime 지정
        staleTime: 60 * 1000,
        retry: shouldRetryQuery,
      },
    },
  })
}

let browserQueryClient: QueryClient | undefined

export function getQueryClient() {
  if (isServer) return makeQueryClient()
  if (!browserQueryClient) browserQueryClient = makeQueryClient()
  return browserQueryClient
}
