import "server-only"

import { z } from "zod"

import { signValue, verifySignature } from "@/lib/auth/signing"

// 지급 내역서 공유 링크 토큰 (F014·F015)
// - 형식: base64url(JSON { v: 1, id, exp }) + "." + base64url(HMAC-SHA256("statement:v1:" + payload))
// - 키는 SESSION_SECRET 재사용, 용도 접두사로 세션 쿠키와 서로 바꿔 쓸 수 없게 함 (PRD 결정 10)
// - 발급 후 30일 유효, 연장·폐기 없음 (PRD 결정 10)
// - 검증 실패 이유(형식·서명·만료·id 불일치)는 구분하지 않고 null 하나로 돌려준다 (존재·만료 여부 비노출)

const STATEMENT_SIGNING_PREFIX = "statement:v1:"

/** 링크 유효기간 (초): 발급 후 30일 */
export const STATEMENT_LINK_MAX_AGE = 60 * 60 * 24 * 30

const tokenPayloadSchema = z.object({
  v: z.literal(1),
  id: z.string().min(1),
  // 만료 시각 (Unix 초)
  exp: z.number().int(),
})

export type StatementTokenPayload = { id: string; exp: number }

function signStatementPayload(payload: string) {
  return signValue(`${STATEMENT_SIGNING_PREFIX}${payload}`)
}

/** 내역서 링크 토큰 발급 (expiresAt은 ISO 문자열, 발급 API 응답·화면 표시용) */
export function createStatementToken(id: string, now = Date.now(), maxAge = STATEMENT_LINK_MAX_AGE) {
  const exp = Math.floor(now / 1000) + maxAge
  const payload = Buffer.from(JSON.stringify({ v: 1, id, exp })).toString("base64url")
  return {
    token: `${payload}.${signStatementPayload(payload)}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  }
}

/** 토큰 검증: 형식 → 서명 → 페이로드 → 만료 → 경로 id 일치 순으로 확인, 하나라도 실패하면 null */
export function verifyStatementToken(
  token: string | null | undefined,
  id: string,
  now = Date.now(),
): StatementTokenPayload | null {
  if (!token) return null
  const [payload, signature, ...rest] = token.split(".")
  if (!payload || !signature || rest.length > 0) return null

  if (!verifySignature(`${STATEMENT_SIGNING_PREFIX}${payload}`, signature)) return null

  try {
    const json: unknown = JSON.parse(Buffer.from(payload, "base64url").toString())
    const result = tokenPayloadSchema.safeParse(json)
    if (!result.success) return null
    if (result.data.exp * 1000 <= now) return null
    if (result.data.id !== id) return null
    return { id: result.data.id, exp: result.data.exp }
  } catch {
    return null
  }
}

/** 공개 내역서 경로: /statements/<id>?t=<token> (절대 주소는 클라이언트가 origin으로 조합) */
export function buildStatementPath(id: string, token: string) {
  return `/statements/${encodeURIComponent(id)}?t=${encodeURIComponent(token)}`
}
