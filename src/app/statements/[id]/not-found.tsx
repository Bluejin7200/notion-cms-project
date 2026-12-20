import { FileX } from "lucide-react"

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

// 내역서 접근 실패 안내 (F014): 위조·만료·없는 건·지급완료 아님 모두 같은 문구 (원인 비공개)
export default function StatementNotFound() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileX className="size-5 text-muted-foreground" aria-hidden />
          <h1>내역서를 찾을 수 없습니다.</h1>
        </CardTitle>
        <CardDescription>
          링크가 만료되었거나 올바르지 않습니다. 발급한 담당자에게 새 링크를 요청해 주세요.
        </CardDescription>
      </CardHeader>
    </Card>
  )
}
