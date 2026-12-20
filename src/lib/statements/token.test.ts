import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { decodeSession, encodeSession } from "@/lib/auth/session"
import { signValue } from "@/lib/auth/signing"
import {
  buildStatementPath,
  createStatementToken,
  STATEMENT_LINK_MAX_AGE,
  verifyStatementToken,
} from "@/lib/statements/token"

// server-only는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

const NOW = Date.UTC(2026, 11, 20, 3, 0, 0) // 2026-12-20T03:00:00Z
const ID = "2c8e1f0a-1234-4abc-9def-0123456789ab"

beforeEach(() => {
  vi.stubEnv("SESSION_SECRET", "s".repeat(32))
})

afterEach(() => {
  vi.unstubAllEnvs()
})

// 페이로드를 직접 만들고 내역서 용도로 서명한 토큰 (형식 오류 케이스용)
function signedToken(payloadJson: string) {
  const payload = Buffer.from(payloadJson).toString("base64url")
  return `${payload}.${signValue(`statement:v1:${payload}`)}`
}

// 문자열의 i번째 글자를 다른 base64url 글자로 바꿈
function flipChar(value: string, index: number) {
  const replacement = value[index] === "A" ? "B" : "A"
  return `${value.slice(0, index)}${replacement}${value.slice(index + 1)}`
}

describe("createStatementToken / verifyStatementToken", () => {
  it("발급한 토큰은 같은 id로 검증을 통과한다", () => {
    const { token } = createStatementToken(ID, NOW)
    const exp = Math.floor(NOW / 1000) + STATEMENT_LINK_MAX_AGE

    expect(verifyStatementToken(token, ID, NOW)).toEqual({ id: ID, exp })
  })

  it("expiresAt은 발급 시각 + 30일의 ISO 문자열", () => {
    const { expiresAt } = createStatementToken(ID, NOW)

    expect(STATEMENT_LINK_MAX_AGE).toBe(60 * 60 * 24 * 30)
    expect(expiresAt).toBe("2027-01-19T03:00:00.000Z")
  })

  it("토큰은 '페이로드.서명' 형식이고 페이로드는 { v: 1, id, exp }", () => {
    const { token } = createStatementToken(ID, NOW)
    const [payload, signature, ...rest] = token.split(".")

    expect(rest).toHaveLength(0)
    expect(signature).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(JSON.parse(Buffer.from(payload, "base64url").toString())).toEqual({
      v: 1,
      id: ID,
      exp: Math.floor(NOW / 1000) + STATEMENT_LINK_MAX_AGE,
    })
  })

  describe("만료 경계", () => {
    const exp = Math.floor(NOW / 1000) + STATEMENT_LINK_MAX_AGE

    it("exp * 1000 === now → null", () => {
      const { token } = createStatementToken(ID, NOW)
      expect(verifyStatementToken(token, ID, exp * 1000)).toBeNull()
    })

    it("만료 1ms 전 → 통과", () => {
      const { token } = createStatementToken(ID, NOW)
      expect(verifyStatementToken(token, ID, exp * 1000 - 1)).toEqual({ id: ID, exp })
    })

    it("maxAge 0 → 발급 즉시 만료", () => {
      const { token } = createStatementToken(ID, NOW, 0)
      expect(verifyStatementToken(token, ID, NOW)).toBeNull()
    })
  })

  describe("변조", () => {
    it.each([
      ["페이로드 1글자", (token: string) => flipChar(token, 3)],
      ["서명 1글자", (token: string) => flipChar(token, token.length - 2)],
      ["서명 길이 다름", (token: string) => token.slice(0, -3)],
    ])("%s → null", (_label, tamper) => {
      const { token } = createStatementToken(ID, NOW)
      expect(verifyStatementToken(tamper(token), ID, NOW)).toBeNull()
    })

    it("다른 키로 서명한 토큰 → null", () => {
      vi.stubEnv("SESSION_SECRET", "o".repeat(32))
      const { token } = createStatementToken(ID, NOW)
      vi.stubEnv("SESSION_SECRET", "s".repeat(32))

      expect(verifyStatementToken(token, ID, NOW)).toBeNull()
    })

    it("용도 접두사 없이 서명한 같은 페이로드 → null", () => {
      const payload = createStatementToken(ID, NOW).token.split(".")[0]
      expect(verifyStatementToken(`${payload}.${signValue(payload)}`, ID, NOW)).toBeNull()
    })
  })

  describe("형식 오류", () => {
    const exp = Math.floor(NOW / 1000) + 60

    it.each([
      ["빈 문자열", ""],
      ["undefined", undefined],
      ["null", null],
      ["점 없음", "abcdef"],
      ["점 2개", "a.b.c"],
      ["빈 페이로드", ".abc"],
      ["빈 서명", "abc."],
      ["base64url 아님", "@@@.###"],
    ])("%s → null", (_label, token) => {
      expect(verifyStatementToken(token, ID, NOW)).toBeNull()
    })

    it.each([
      ["JSON 아님", "not-json"],
      ["v: 2", JSON.stringify({ v: 2, id: ID, exp })],
      ["v 없음", JSON.stringify({ id: ID, exp })],
      ["id 빈 문자열", JSON.stringify({ v: 1, id: "", exp })],
      ["exp 문자열", JSON.stringify({ v: 1, id: ID, exp: String(exp) })],
      ["exp 소수", JSON.stringify({ v: 1, id: ID, exp: exp + 0.5 })],
    ])("서명은 맞지만 페이로드가 %s → null", (_label, payloadJson) => {
      expect(verifyStatementToken(signedToken(payloadJson), ID, NOW)).toBeNull()
    })
  })

  it("토큰 id와 경로 id가 다르면 null", () => {
    const { token } = createStatementToken("page-A", NOW)

    expect(verifyStatementToken(token, "page-B", NOW)).toBeNull()
    expect(verifyStatementToken(token, "page-A", NOW)).not.toBeNull()
  })

  describe("세션 쿠키와 교차 사용", () => {
    it("세션 쿠키 값을 내역서 토큰으로 검증 → null", () => {
      const cookie = encodeSession({ name: "데모", email: "demo@example.com" }, 3600, NOW)
      expect(verifyStatementToken(cookie, ID, NOW)).toBeNull()
    })

    it("내역서 토큰을 세션 쿠키로 복원 → null", () => {
      const { token } = createStatementToken(ID, NOW)
      expect(decodeSession(token, NOW)).toBeNull()
    })
  })

  it("운영 환경에서 SESSION_SECRET이 없으면 발급 시 오류 (세션과 같은 규칙)", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("SESSION_SECRET", "")

    expect(() => createStatementToken(ID, NOW)).toThrow("SESSION_SECRET")
  })
})

describe("buildStatementPath", () => {
  it("/statements/<id>?t=<token> 형식", () => {
    expect(buildStatementPath(ID, "abc.def")).toBe(`/statements/${ID}?t=abc.def`)
  })

  it("id·토큰의 특수 문자를 인코딩한다", () => {
    expect(buildStatementPath("a/b c", "x+y=z&w")).toBe("/statements/a%2Fb%20c?t=x%2By%3Dz%26w")
  })
})
