"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { LogIn } from "lucide-react"

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { buttonVariants } from "@/components/ui/button"
import { buildLoginHref } from "@/lib/auth/login-href"
import { cn } from "@/lib/utils"

// 세션 만료(API 401) 안내: 다시 시도해도 같은 오류이므로 재시도 대신 로그인으로 안내
// /api 경로는 proxy를 거치지 않아 자동 리다이렉트가 없음 → 현재 경로를 next로 담아 로그인 후 복귀
export function SessionExpiredAlert() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const query = searchParams.toString()
  const loginHref = buildLoginHref(query ? `${pathname}?${query}` : pathname)

  return (
    <Alert variant="destructive">
      <LogIn />
      <AlertTitle>로그인이 만료되었습니다.</AlertTitle>
      <AlertDescription>다시 로그인하면 보던 화면으로 돌아옵니다.</AlertDescription>
      <AlertAction>
        <Link href={loginHref} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          다시 로그인
        </Link>
      </AlertAction>
    </Alert>
  )
}
