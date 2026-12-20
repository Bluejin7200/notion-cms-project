// 다운로드 응답 헤더 유틸 (서버·클라이언트 공용 순수 함수)
// - PDF 내역서(F015)·CSV 내보내기(F018)의 한글 파일명용
// - Content-Disposition: ASCII 대체 이름(filename)과 UTF-8 이름(filename*)을 함께 보낸다 (RFC 6266·5987)

// 파일 시스템에서 쓸 수 없는 문자 / \ : * ? " < > | 와 제어문자(U+0000–001F, U+007F)
const FORBIDDEN_CHARS = /[/\\:*?"<>|\u0000-\u001f\u007f]/g
const WHITESPACE_RUN = /\s+/g
const EDGE_TRIM = /^[_.]+|[_.]+$/g

/**
 * 파일명 안전화
 * - 금지 문자·제어문자 제거 (헤더 주입 방지: CR·LF도 제거됨), 연속 공백 → "_", 앞뒤 "_"·"." 제거
 * - 최대 길이는 코드 포인트 기준으로 자른다 (이모지 등 서로게이트 쌍을 반으로 자르지 않음)
 * - 결과가 비면 빈 문자열 → 호출자가 대체 이름을 쓴다
 */
export function sanitizeFileName(name: string, maxLength = Number.POSITIVE_INFINITY): string {
  // 짝 없는 서로게이트는 U+FFFD로 바꿔 둔다 (encodeURIComponent의 URIError 방지)
  const cleaned = name
    .toWellFormed()
    .replace(FORBIDDEN_CHARS, "").replace(WHITESPACE_RUN, "_").replace(EDGE_TRIM, "")
  const truncated = Array.from(cleaned).slice(0, Math.max(0, maxLength)).join("")
  // 잘린 끝에 "_"·"."가 남을 수 있어 한 번 더 정리
  return truncated.replace(EDGE_TRIM, "")
}

/**
 * RFC 5987 ext-value 인코딩
 * - encodeURIComponent가 남기는 ' ( ) * 도 attr-char가 아니므로 퍼센트 인코딩
 * - 짝 없는 서로게이트는 U+FFFD로 바꿔 예외 없이 인코딩
 */
export function encodeRfc5987Value(value: string): string {
  // 짝 없는 서로게이트가 있으면 encodeURIComponent가 URIError를 던지므로 U+FFFD로 바꾼 뒤 인코딩
  return encodeURIComponent(value.toWellFormed()).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

/**
 * 첨부 파일 Content-Disposition 값
 * - filename: 구형 브라우저용 ASCII 대체 이름 (출력 가능한 ASCII만 남기고 " \ 제거)
 * - filename*: UTF-8 원래 이름 (한글 그대로 저장)
 * @example buildAttachmentDisposition("지급내역서_a.pdf", "statement.pdf")
 *   → attachment; filename="statement.pdf"; filename*=UTF-8''%EC%A7%80...
 */
export function buildAttachmentDisposition(fileName: string, asciiFallback: string): string {
  const fallback = asciiFallback.replace(/[^\x20-\x7e]|["\\]/g, "")
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeRfc5987Value(fileName)}`
}
