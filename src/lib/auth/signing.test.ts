import { createHmac } from "node:crypto"

import { afterEach, describe, expect, it, vi } from "vitest"

import { getSigningSecret, signValue, verifySignature } from "@/lib/auth/signing"

const SECRET_A = "a".repeat(32)
const SECRET_B = "b".repeat(32)

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("getSigningSecret", () => {
  it("32자 이상 SESSION_SECRET이 있으면 그 값을 쓴다", () => {
    vi.stubEnv("SESSION_SECRET", SECRET_A)
    expect(getSigningSecret()).toBe(SECRET_A)
  })

  it("개발 환경에서 키가 없거나 짧으면 개발용 기본 키를 쓴다", () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("SESSION_SECRET", "short")
    expect(getSigningSecret()).toBe("dev-only-insecure-session-secret-change-me")
  })

  it.each([
    ["없음", ""],
    ["31자", "x".repeat(31)],
  ])("운영 환경에서 키가 %s이면 오류", (_label, secret) => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("SESSION_SECRET", secret)
    expect(() => getSigningSecret()).toThrow("SESSION_SECRET")
  })
})

describe("signValue / verifySignature", () => {
  it("HMAC-SHA256 base64url 서명을 만든다", () => {
    vi.stubEnv("SESSION_SECRET", SECRET_A)
    const expected = createHmac("sha256", SECRET_A).update("hello").digest("base64url")
    expect(signValue("hello")).toBe(expected)
  })

  it("같은 값·같은 키의 서명은 검증을 통과한다", () => {
    vi.stubEnv("SESSION_SECRET", SECRET_A)
    expect(verifySignature("hello", signValue("hello"))).toBe(true)
  })

  it.each([
    ["값이 다름", "hellO", () => signValue("hello")],
    ["서명 1글자 변조", "hello", () => `${signValue("hello").slice(0, -1)}${signValue("hello").endsWith("A") ? "B" : "A"}`],
    ["서명 길이 다름", "hello", () => signValue("hello").slice(0, -2)],
    ["빈 서명", "hello", () => ""],
  ])("%s → false (예외 없음)", (_label, value, makeSignature) => {
    vi.stubEnv("SESSION_SECRET", SECRET_A)
    expect(verifySignature(value, makeSignature())).toBe(false)
  })

  it("다른 키로 만든 서명은 통과하지 못한다", () => {
    vi.stubEnv("SESSION_SECRET", SECRET_B)
    const signedWithB = signValue("hello")
    vi.stubEnv("SESSION_SECRET", SECRET_A)
    expect(verifySignature("hello", signedWithB)).toBe(false)
  })
})
