import { apiError } from "@/lib/api/response"
import { getSession } from "@/lib/auth/get-session"
import { buildAttachmentDisposition } from "@/lib/http/content-disposition"
import { renderSamplePdf } from "@/lib/statements/pdf/render"

// PDF 생성 확인용 임시 라우트: GET /api/statements/pdf-check (T102 스파이크, T121에서 삭제)
// - 로그인 필요 (proxy.ts matcher에 /api가 없으므로 직접 세션 확인)
// - Notion 데이터 없이 고정 한글 샘플 문서만 생성
// - runtime 기본값이 nodejs라 따로 지정하지 않는다 (Next 16 route segment config 문서)
export async function GET() {
  if (!(await getSession())) return apiError("로그인이 필요합니다.", 401)

  try {
    const buffer = await renderSamplePdf()
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        // 한글 파일명 헤더(T107)도 함께 확인: 브라우저는 filename*의 한글 이름으로 저장
        "Content-Disposition": buildAttachmentDisposition("PDF확인용_샘플.pdf", "pdf-check.pdf"),
        "Cache-Control": "private, no-store",
      },
    })
  } catch (error) {
    // 원문 메시지는 응답·로그에 남기지 않고 오류 이름만 기록
    console.error("[statements] PDF 생성 실패", error instanceof Error ? error.name : typeof error)
    return apiError("PDF를 만들지 못했습니다. 잠시 후 다시 시도해주세요.", 500)
  }
}
