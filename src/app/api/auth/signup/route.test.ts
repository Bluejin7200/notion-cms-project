import { describe, expect, it } from "vitest"

import { POST as login } from "@/app/api/auth/login/route"
import { POST as signup } from "@/app/api/auth/signup/route"
import { decodeSession, SESSION_COOKIE, SESSION_HINT_COOKIE, SESSION_MAX_AGE } from "@/lib/auth/session"

// 로그인·회원가입 Route Handler: 세션 쿠키 발급 (setSessionCookies 공용)

function post(body: unknown) {
  return new Request("http://localhost/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

/** Set-Cookie 헤더 → 이름별 원문 */
function setCookies(response: Response) {
  return Object.fromEntries(
    response.headers.getSetCookie().map((cookie) => [cookie.split("=")[0], cookie])
  )
}

function cookieValue(raw: string) {
  return decodeURIComponent(raw.split(";")[0].split("=").slice(1).join("="))
}

const validSignup = {
  name: "홍길동",
  email: "hong@example.com",
  password: "abcd1234",
  confirmPassword: "abcd1234",
  terms: true,
}

describe("POST /api/auth/signup", () => {
  it("가입 즉시 세션 쿠키를 설정하고 201로 사용자 정보를 반환한다", async () => {
    const response = await signup(post(validSignup))
    const cookies = setCookies(response)

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ user: { name: "홍길동", email: "hong@example.com" } })
    // 서명된 세션 쿠키는 가입한 이름·이메일로 복원된다
    expect(decodeSession(cookieValue(cookies[SESSION_COOKIE]))).toEqual({
      name: "홍길동",
      email: "hong@example.com",
    })
    expect(cookies[SESSION_COOKIE]).toMatch(/HttpOnly/i)
    expect(cookies[SESSION_COOKIE]).toContain(`Max-Age=${SESSION_MAX_AGE.default}`)
    // 헤더 표시용 힌트는 JS에서 읽어야 하므로 httpOnly가 아니다
    expect(cookieValue(cookies[SESSION_HINT_COOKIE])).toBe("1")
    expect(cookies[SESSION_HINT_COOKIE]).not.toMatch(/HttpOnly/i)
  })

  it.each([
    ["이메일 형식 오류", { ...validSignup, email: "not-an-email" }],
    ["비밀번호 확인 불일치", { ...validSignup, confirmPassword: "abcd9999" }],
    ["약관 미동의", { ...validSignup, terms: false }],
  ])("입력 검증 실패(%s)면 400이고 세션 쿠키를 설정하지 않는다", async (_, body) => {
    const response = await signup(post(body))

    expect(response.status).toBe(400)
    expect(response.headers.getSetCookie()).toEqual([])
  })
})

describe("POST /api/auth/login", () => {
  it("형식이 맞으면 이메일 앞부분을 이름으로 세션 쿠키를 설정한다 (기본 1일)", async () => {
    const response = await login(post({ email: "demo@example.com", password: "x", remember: false }))
    const cookies = setCookies(response)

    expect(response.status).toBe(200)
    expect(decodeSession(cookieValue(cookies[SESSION_COOKIE]))).toEqual({
      name: "demo",
      email: "demo@example.com",
    })
    expect(cookies[SESSION_COOKIE]).toContain(`Max-Age=${SESSION_MAX_AGE.default}`)
    expect(cookieValue(cookies[SESSION_HINT_COOKIE])).toBe("1")
  })

  it("로그인 상태 유지면 30일로 설정한다", async () => {
    const response = await login(post({ email: "demo@example.com", password: "x", remember: true }))

    expect(setCookies(response)[SESSION_COOKIE]).toContain(`Max-Age=${SESSION_MAX_AGE.remember}`)
  })

  it("이메일 형식이 아니면 400이고 쿠키를 설정하지 않는다", async () => {
    const response = await login(post({ email: "nope", password: "x", remember: false }))

    expect(response.status).toBe(400)
    expect(response.headers.getSetCookie()).toEqual([])
  })
})
