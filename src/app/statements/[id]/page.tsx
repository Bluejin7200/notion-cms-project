import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CircleAlert } from "lucide-react"

import { StatementView } from "@/components/statements/statement-view"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toNotionHttpError } from "@/lib/notion/errors"
import { getStatement, type StatementResult } from "@/lib/statements/data"

// 공개 지급 내역서 페이지 (F014): /statements/<id>?t=<토큰>, 로그인 불필요 (proxy matcher 밖)
// - searchParams를 읽으므로 요청마다 동적 렌더링, 캐시하지 않음 (매번 지급완료 여부 재확인)
// - 실패 원인(위조·만료·t 누락·다른 id·없는 건·지급완료 아님)은 모두 같은 notFound() → 404 한 화면
// - notFound()는 스트리밍 전에 호출해야 404 상태가 된다 → 이 경로에는 loading.tsx·Suspense를 두지 않는다
// - robots·referrer는 정적 metadata로 (generateMetadata는 body 끝에 스트리밍될 수 있음)

export const metadata: Metadata = {
  title: "지급 내역서",
  robots: { index: false, follow: false },
  // 페이지에서 나가는 요청에 토큰이 담긴 주소가 Referer로 전달되지 않게
  referrer: "no-referrer",
}

// Notion 일시 장애(429·5xx·연결 오류)일 때만 보여 주는 안내
function StatementUnavailable() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CircleAlert className="size-5 text-muted-foreground" aria-hidden />
          <h1>내역서를 불러오지 못했습니다.</h1>
        </CardTitle>
        <CardDescription>잠시 후 다시 시도해 주세요.</CardDescription>
      </CardHeader>
    </Card>
  )
}

export default async function StatementPage({ params, searchParams }: PageProps<"/statements/[id]">) {
  const { id } = await params
  const { t } = await searchParams
  // t가 없거나 여러 개(?t=a&t=b)면 토큰 검증 없이 바로 404
  if (typeof t !== "string") notFound()

  let result: StatementResult
  try {
    result = await getStatement(id, t, new Date())
  } catch (error) {
    // 없는 건 계열(404)은 다른 실패와 같은 화면, 나머지는 일시 장애 안내 (원문 메시지는 로그에도 남기지 않음)
    if (toNotionHttpError(error).status === 404) notFound()
    return <StatementUnavailable />
  }

  if (result.kind === "not-found") notFound()
  // PDF 다운로드도 같은 토큰으로 검증 (T121)
  const pdfHref = `/api/statements/${encodeURIComponent(id)}/pdf?t=${encodeURIComponent(t)}`
  return <StatementView statement={result.statement} pdfHref={pdfHref} />
}
