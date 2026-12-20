import { format, formatDistanceToNow } from "date-fns"
import { ko } from "date-fns/locale"

// 한국어 기본값을 적용한 포맷 유틸 (날짜: date-fns, 숫자: 내장 Intl)

type DateInput = Date | string | number

/** 날짜 포맷. 기본값 예: 2026. 10. 04. */
export function formatDate(date: DateInput, pattern = "yyyy. MM. dd.") {
  return format(new Date(date), pattern, { locale: ko })
}

/**
 * 날짜만 있는 문자열(YYYY-MM-DD)을 formatDate와 같은 모양으로 표시. 예: 2026-11-20 → 2026. 11. 20.
 * Date로 바꾸지 않으므로 브라우저 시간대와 관계없이 같은 날짜를 보여준다
 * (new Date("2026-11-20")은 UTC 자정이라 UTC보다 늦은 시간대에서는 하루 전으로 표시됨).
 * 형식이 다르면 원문을 그대로 반환
 */
export function formatIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${match[1]}. ${match[2]}. ${match[3]}.` : value
}

/** 현재 기준 상대 시간. 예: 3분 전 */
export function formatRelative(date: DateInput) {
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: ko })
}

/**
 * 데이터 조회 시각 → "마지막 갱신" 상대 시간 (F016). now는 호출자가 넣는다 (테스트·하이드레이션 대비)
 * - 10초 미만·미래 시각(클라이언트 시계가 느림) → "방금 전"
 * - 60초 미만 "n초 전", 60분 미만 "n분 전", 그 이상 "n시간 전"
 * - 잘못된 시각 문자열 → 빈 문자열
 */
export function formatRelativeTime(fetchedAt: string, now: number): string {
  const time = Date.parse(fetchedAt)
  if (Number.isNaN(time)) return ""

  const seconds = Math.floor((now - time) / 1000)
  if (seconds < 10) return "방금 전"
  if (seconds < 60) return `${seconds}초 전`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}분 전`
  return `${Math.floor(minutes / 60)}시간 전`
}

/** 천 단위 구분 숫자. 예: 1,234,567 */
export function formatNumber(value: number, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat("ko-KR", options).format(value)
}

/** 통화 포맷. 예: ₩12,000 */
export function formatCurrency(value: number, currency = "KRW") {
  return new Intl.NumberFormat("ko-KR", { style: "currency", currency }).format(
    value
  )
}

/** 축약 숫자. 예: 1.2만 */
export function formatCompactNumber(value: number) {
  return new Intl.NumberFormat("ko-KR", { notation: "compact" }).format(value)
}
