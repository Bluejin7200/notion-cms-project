import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PDF 한글 글꼴을 서버 함수에 포함 (F015)
  // - 키는 라우트 경로 picomatch 글롭, 값은 프로젝트 루트 기준 글롭 (Next 16 output 문서)
  // - /api/statements/** 하나로 확인용 라우트와 이후 내역서 PDF 라우트([id] 대괄호 이스케이프 불필요)를 함께 덮는다
  outputFileTracingIncludes: {
    "/api/statements/**": ["./assets/fonts/**/*"],
  },
};

export default nextConfig;
