"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { useLoggedIn } from "@/hooks/use-logged-in"
import { cn } from "@/lib/utils"

// 홈 Hero의 주 버튼: 비로그인 "로그인" → /login, 로그인 상태 "대시보드로 이동" → /dashboard
// 정적 홈 HTML은 비로그인 상태로 생성되고(useLoggedIn 서버 값 false), 힌트 쿠키가 있으면 하이드레이션 후 바뀜
// (로그인 상태에서 /login으로 가도 proxy가 /dashboard로 보내므로 전환 전 클릭도 같은 곳에 도착)
export function HeroAuthAction() {
  const loggedIn = useLoggedIn()

  return (
    <Link
      href={loggedIn ? "/dashboard" : "/login"}
      className={cn(buttonVariants({ size: "lg" }), "px-4")}
    >
      {loggedIn ? "대시보드로 이동" : "로그인"} <ArrowRight />
    </Link>
  )
}
