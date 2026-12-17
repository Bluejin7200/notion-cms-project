import { NextResponse } from "next/server"

import { apiError, parseBody } from "@/lib/api/response"
import { SESSION_MAX_AGE, type Session } from "@/lib/auth/session"
import { setSessionCookies } from "@/lib/auth/session-response"
import { signupSchema } from "@/lib/validations/auth"

// 데모 회원가입: 검증만 하고 저장하지 않음 (실제 서비스에서는 사용자 생성 로직으로 교체)
// 가입 즉시 로그인 상태로 만들어 대시보드로 바로 이동 (PRD 회원가입 페이지: 성공 → 대시보드)
export async function POST(request: Request) {
  const { data, error } = await parseBody(request, signupSchema)
  if (!data) return apiError(error)

  const session: Session = { name: data.name, email: data.email }

  return setSessionCookies(
    NextResponse.json({ user: session }, { status: 201 }),
    session,
    SESSION_MAX_AGE.default
  )
}
