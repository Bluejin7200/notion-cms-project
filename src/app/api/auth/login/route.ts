import { NextResponse } from "next/server"

import { apiError, parseBody } from "@/lib/api/response"
import { SESSION_MAX_AGE, type Session } from "@/lib/auth/session"
import { setSessionCookies } from "@/lib/auth/session-response"
import { loginSchema } from "@/lib/validations/auth"

// 데모 로그인: 형식만 맞으면 어떤 계정이든 로그인 처리 (세션 쿠키는 서명되어 위조 불가)
export async function POST(request: Request) {
  const { data, error } = await parseBody(request, loginSchema)
  if (!data) return apiError(error)

  const session: Session = { name: data.email.split("@")[0], email: data.email }
  const maxAge = data.remember ? SESSION_MAX_AGE.remember : SESSION_MAX_AGE.default

  return setSessionCookies(NextResponse.json({ user: session }), session, maxAge)
}
