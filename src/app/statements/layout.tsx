import { FileText } from "lucide-react"

import { siteConfig } from "@/config/site"

// 공개 지급 내역서 레이아웃 (F014): 로그인 없이 공유 링크로 여는 화면
// - 마케팅 헤더·대시보드 사이드바와 분리. 로그인·메뉴 링크를 두지 않는다
// - 서비스명은 링크가 아닌 텍스트 (요청자가 앱 안으로 들어올 일이 없음)
export default function StatementsLayout({ children }: LayoutProps<"/statements">) {
  return (
    <main className="flex min-h-svh flex-col items-center gap-6 bg-muted/40 px-4 py-10 print:bg-transparent print:py-0">
      <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <FileText className="size-4" aria-hidden />
        {siteConfig.name}
      </p>
      <div className="w-full max-w-2xl">{children}</div>
    </main>
  )
}
