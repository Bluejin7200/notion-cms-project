import { Logo } from "@/components/common/logo"
import { FadeIn } from "@/components/motion/fade-in"

// 인증 영역 레이아웃: 화면 중앙에 로고와 카드 배치
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 px-4 py-10">
      <Logo className="text-lg" />
      <FadeIn immediate className="flex w-full justify-center">
        {children}
      </FadeIn>
      {/* 과제 확인용 안내: README를 읽지 않고 접속해도 막히지 않게 (T091) */}
      <p className="max-w-sm text-center text-sm text-muted-foreground">
        데모 로그인입니다. 형식만 맞으면 아무 이메일·비밀번호로 로그인되고, 회원가입을 하면 바로
        대시보드로 이동합니다.
      </p>
    </main>
  )
}
