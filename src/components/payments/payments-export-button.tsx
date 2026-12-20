"use client"

import { useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { usePaymentsParams } from "@/hooks/use-payments-params"
import { downloadPaymentsCsv, getExportErrorMessage, normalizePaymentsParams } from "@/lib/api/payments"

type PaymentsExportButtonProps = {
  className?: string
}

/** Blob을 임시 링크로 저장시키고 URL을 바로 해제한다 */
function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  anchor.rel = "noopener"
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  // 클릭 직후 해제해도 다운로드는 이어진다. 일부 브라우저 대비로 다음 틱에 해제
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

// 목록 CSV 내려받기 (F018): 현재 URL 조건 그대로, 페이지 무관 전체 결과
// 0건이어도 머리글만 있는 CSV를 내려받는다 (버튼을 막지 않음). 오류만 토스트로 안내
export function PaymentsExportButton({ className }: PaymentsExportButtonProps) {
  const [{ q, status, overdue, upcoming, category }] = usePaymentsParams()
  const [isDownloading, setIsDownloading] = useState(false)

  async function handleDownload() {
    setIsDownloading(true)
    try {
      // 목록 조회와 같은 검색어 보정 (손으로 고친 긴 q가 400이 되지 않게)
      const { q: normalizedQ } = normalizePaymentsParams({ q, page: 1 })
      const { blob, fileName } = await downloadPaymentsCsv({
        q: normalizedQ.trim(),
        status: status ?? undefined,
        overdue,
        upcoming,
        category: category ?? undefined,
      })
      saveBlob(blob, fileName)
    } catch (error) {
      toast.error(getExportErrorMessage(error))
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <Button
      variant="outline"
      className={className}
      disabled={isDownloading}
      aria-label="현재 조건으로 CSV 내려받기"
      onClick={() => void handleDownload()}
    >
      {isDownloading ? (
        <Loader2 data-icon="inline-start" className="animate-spin" />
      ) : (
        <Download data-icon="inline-start" />
      )}
      CSV
    </Button>
  )
}
