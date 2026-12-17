import Link from "next/link"
import { ArrowRight, Database, FileCheck2, LayoutDashboard, ListFilter } from "lucide-react"

import { Cta } from "@/components/sections/cta"
import { Faq, type FaqItem } from "@/components/sections/faq"
import { FeatureGrid, type Feature } from "@/components/sections/feature-grid"
import { Hero } from "@/components/sections/hero"
import { HeroAuthAction } from "@/components/sections/hero-auth-action"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// 서비스 기능 소개 (스타터킷 기술 소개를 지급 요청 기능으로 교체, T093)
const features: Feature[] = [
  {
    icon: LayoutDashboard,
    title: "대시보드 요약",
    description:
      "이번 주·이번 달 지급 예정 금액과 연체 건수·금액, 상태별 건수를 한 화면에서 확인합니다. 카드를 누르면 해당 조건의 목록으로 이동합니다.",
  },
  {
    icon: ListFilter,
    title: "목록 검색·필터",
    description:
      "제목·수령처·요청자로 검색하고 상태와 \"연체만\"으로 좁힙니다. 조건은 주소에 남아 새로고침·링크 공유 후에도 유지됩니다.",
  },
  {
    icon: FileCheck2,
    title: "상세 확인·처리",
    description:
      "증빙 링크와 마스킹된 계좌를 확인하고 승인·지급완료·반려(사유 필수)를 처리합니다. 처리일은 자동으로 기록됩니다.",
  },
  {
    icon: Database,
    title: "Notion 연동",
    description:
      "지급 요청 등록은 Notion에서 하고, 웹에서 처리한 상태·처리일·반려 사유는 Notion 데이터베이스에 바로 기록됩니다.",
  },
]

// 서비스 FAQ (스타터킷 기술 FAQ를 교체, T093)
const faqs: FaqItem[] = [
  {
    question: "로그인은 어떻게 하나요?",
    answer:
      "데모 로그인입니다. 형식만 맞으면 아무 이메일·비밀번호로 로그인되고, 회원가입을 하면 바로 대시보드로 이동합니다.",
  },
  {
    question: "Notion에서 고친 내용은 언제 반영되나요?",
    answer:
      "목록과 대시보드는 최대 60초 늦게 반영됩니다. 바로 확인하려면 목록·대시보드의 새로고침 버튼을 누르세요. 웹에서 처리한 결과는 즉시 반영됩니다.",
  },
  {
    question: "어떤 상태로 바꿀 수 있나요?",
    answer:
      "요청은 승인 또는 반려, 승인은 지급완료 또는 반려로 바꿀 수 있습니다. 반려에는 사유가 필요하고, 지급완료·반려는 최종 상태라 웹에서 되돌릴 수 없습니다.",
  },
  {
    question: "실제 지급 데이터인가요?",
    answer:
      "아니요. 스터디용 프로젝트라 Notion에는 샘플 데이터만 들어 있으며, 계좌는 마스킹된 값만 저장합니다.",
  },
]

export default function Home() {
  return (
    <>
      <Hero
        badge="Notion 연동 · 지급 관리"
        title={
          <>
            지급 요청의 승인부터 지급까지
            <br /> 한 화면에서 관리하세요
          </>
        }
        description="Notion에 등록한 지급 요청을 모아 승인·지급완료·반려를 처리하고, 이번 주·이번 달 지급 예정 금액과 연체 건을 한눈에 확인합니다."
        actions={
          <>
            <HeroAuthAction />
            <Link
              href="/#features"
              className={cn(buttonVariants({ size: "lg", variant: "outline" }), "px-4")}
            >
              기능 보기
            </Link>
          </>
        }
      />

      <FeatureGrid
        id="features"
        title="주요 기능"
        description="지급 요청의 확인부터 처리까지 필요한 기능만 담았습니다."
        features={features}
      />

      <Faq id="faq" items={faqs} />

      <Cta
        title="지금 바로 시작하세요"
        description="데모 계정으로 로그인해 지급 현황을 확인하고 요청을 처리해 보세요."
        actions={
          <>
            <Link
              href="/dashboard"
              className={cn(buttonVariants({ size: "lg", variant: "secondary" }), "px-4")}
            >
              대시보드 둘러보기 <ArrowRight />
            </Link>
            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: "lg", variant: "ghost" }),
                "px-4 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              )}
            >
              로그인
            </Link>
          </>
        }
      />
    </>
  )
}
