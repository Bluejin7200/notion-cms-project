"use client"

import { useSyncExternalStore } from "react"

import { formatKstDateTime } from "@/lib/date-kst"
import { formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"

/** 상대 시간을 다시 계산하는 간격 */
const TICK_MS = 30_000

// 화면 전체가 함께 쓰는 "현재 시각" 저장소: 구독자가 있을 때만 30초마다 갱신한다
// getSnapshot은 다음 갱신 전까지 같은 값을 돌려줘야 하므로 Date.now()를 직접 돌려주지 않는다
let currentNow = 0
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    currentNow = Date.now()
    timer = setInterval(() => {
      currentNow = Date.now()
      for (const notify of listeners) notify()
    }, TICK_MS)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
      // 다음 구독 전까지 오래된 시각이 쓰이지 않게 비운다
      currentNow = 0
    }
  }
}

/** 마운트 전(서버 렌더·하이드레이션)에는 null → 상대 시간을 그리지 않아 불일치가 없다 */
function useNow(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => (currentNow === 0 ? null : currentNow),
    () => null
  )
}

/** ISO 시각 → KST 절대 시각 (마우스 오버 표시용), 잘못된 값이면 빈 문자열 */
function toKstLabel(fetchedAt: string): string {
  const date = new Date(fetchedAt)
  return Number.isNaN(date.getTime()) ? "" : `${formatKstDateTime(date)} (KST)`
}

type LastUpdatedProps = {
  /** 데이터를 Notion에서 가져와 캐시에 저장한 시각 (ISO). 아직 응답 전이면 undefined */
  fetchedAt: string | undefined
  className?: string
}

/**
 * "마지막 갱신 n초 전" (F016). 마우스를 올리면 KST 절대 시각
 * - 요청 시각이 아니라 서버가 Notion에서 가져온 시각이라, 캐시가 남아 있으면 새로고침 전까지 늘어난다
 * - 새로고침 직후 다음 계산 전까지는 이전 현재 시각 기준이라 미래 시각 → "방금 전"으로 보인다
 */
export function LastUpdated({ fetchedAt, className }: LastUpdatedProps) {
  const now = useNow()
  const relative = fetchedAt && now !== null ? formatRelativeTime(fetchedAt, now) : ""

  // 자리만 잡아 두어 값이 들어올 때 레이아웃이 흔들리지 않게 한다
  if (!fetchedAt || !relative) {
    return <span className={cn("h-4 text-xs", className)} aria-hidden />
  }

  return (
    <p className={cn("text-xs text-muted-foreground tabular-nums", className)}>
      마지막 갱신{" "}
      <time dateTime={fetchedAt} title={toKstLabel(fetchedAt)}>
        {relative}
      </time>
    </p>
  )
}
