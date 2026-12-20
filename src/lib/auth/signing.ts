import { createHmac, timingSafeEqual } from "node:crypto"

// HMAC-SHA256 서명 공용 유틸 (세션 쿠키·지급 내역서 링크 토큰이 함께 사용)
// - 키는 SESSION_SECRET 하나를 재사용한다 (PRD 결정 10). 키를 바꾸면 로그인 세션과 내역서 링크가 함께 무효
// - 용도가 다른 값끼리 서명을 바꿔 쓸 수 없도록, 세션 외 용도는 서명 대상 앞에 용도 접두사를 붙인다
//   예: 내역서 토큰은 signValue("statement:v1:" + payload). 세션은 접두사 없이 기존 형식 유지(기존 쿠키 호환)
// - server-only를 넣지 않는다: proxy.ts(Node 런타임)가 session.ts를 통해 사용. node:crypto라 브라우저 번들에는 들어갈 수 없음

// 개발·테스트 환경에서만 쓰는 기본 키 (운영에서는 SESSION_SECRET 필수)
const DEV_SECRET = "dev-only-insecure-session-secret-change-me"

/** 서명 키 조회: 운영에서 SESSION_SECRET이 없거나 32자 미만이면 오류 */
export function getSigningSecret() {
  const secret = process.env.SESSION_SECRET
  if (secret && secret.length >= 32) return secret
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET 환경변수(32자 이상)를 설정해주세요. 예: openssl rand -base64 32")
  }
  return DEV_SECRET
}

/** 값의 HMAC-SHA256 서명 (base64url) */
export function signValue(value: string) {
  return createHmac("sha256", getSigningSecret()).update(value).digest("base64url")
}

/** 서명 검증 (상수 시간 비교) */
export function verifySignature(value: string, signature: string) {
  // 길이가 다르면 timingSafeEqual이 예외를 던지므로 먼저 비교 (타이밍 공격 방지용 상수 시간 비교)
  const expected = Buffer.from(signValue(value))
  const actual = Buffer.from(signature)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
