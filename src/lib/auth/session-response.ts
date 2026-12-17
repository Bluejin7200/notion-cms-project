import type { NextResponse } from "next/server"

import { encodeSession, SESSION_COOKIE, SESSION_HINT_COOKIE, type Session } from "@/lib/auth/session"

// 세션 쿠키 발급 (로그인·회원가입 Route Handler 공용, 서버 전용)
// - SESSION_COOKIE: 서명된 세션, httpOnly (권한 확인용)
// - SESSION_HINT_COOKIE: 헤더 표시용 로그인 힌트, JS에서 읽어야 하므로 httpOnly 아님
export function setSessionCookies(response: NextResponse, session: Session, maxAge: number) {
  const cookieOptions = {
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  } as const

  response.cookies.set(SESSION_COOKIE, encodeSession(session, maxAge), { ...cookieOptions, httpOnly: true })
  response.cookies.set(SESSION_HINT_COOKIE, "1", cookieOptions)
  return response
}
