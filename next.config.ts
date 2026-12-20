import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PDF 한글 글꼴을 서버 함수에 포함 (F015)
  // - 키는 라우트 경로 picomatch 글롭, 값은 프로젝트 루트 기준 글롭 (Next 16 output 문서)
  // - /api/statements/** 로 내역서 PDF 라우트(/api/statements/[id]/pdf, 대괄호 이스케이프 불필요)를 덮는다
  outputFileTracingIncludes: {
    "/api/statements/**": ["./assets/fonts/**/*"],
  },
  // 공개 지급 내역서 (F014): 브라우저·중간 서버 저장 금지, 검색엔진 색인 금지, Referer로 토큰 주소 전달 금지
  // (페이지 metadata의 robots·referrer와 같은 정책을 응답 헤더로도 한 번 더 건다)
  async headers() {
    return [
      {
        source: "/statements/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};

export default nextConfig;
