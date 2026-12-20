import "server-only"

import path from "node:path"

import { Font } from "@react-pdf/renderer"

// PDF 한글 글꼴 등록 (F015)
// - Noto Sans KR(SIL OFL 1.1)을 한글 음절·자모·ASCII·라틴-1·일반 기호·₩로 서브셋한 TTF (assets/fonts/OFL.txt)
// - 배포 함수에 포함되도록 next.config.ts의 outputFileTracingIncludes에 assets/fonts를 등록했다
// - process.cwd() 기준 경로: 로컬(dev·start)과 Vercel 함수 모두 프로젝트 루트가 작업 디렉터리

export const PDF_FONT_FAMILY = "NotoSansKR"

const FONT_DIR = path.join(process.cwd(), "assets", "fonts")

export const PDF_FONT_FILES = {
  regular: path.join(FONT_DIR, "NotoSansKR-Regular.subset.ttf"),
  bold: path.join(FONT_DIR, "NotoSansKR-Bold.subset.ttf"),
} as const

const HANGUL_PATTERN = /[\u3130-\u318F\uAC00-\uD7A3]/
// 한글 한 글자 또는 연속된 비한글 구간 (숫자·영문·기호 묶음은 쪼개지 않음)
const LINE_BREAK_UNIT = /[\u3130-\u318F\uAC00-\uD7A3]|[^\u3130-\u318F\uAC00-\uD7A3]+/g

// react-pdf 분할 결과 한 조각 (@react-pdf/font의 HyphenatedPart와 같은 형태)
// - 문자열만 돌려주면 끊긴 자리에 하이픈 '-'이 붙으므로, 한글 조각은 hyphen: null로 하이픈을 끈다
export type LineBreakPart = string | { string: string; hyphen: null }

/**
 * 줄바꿈 단위 분할 콜백
 * - 기본 콜백은 영어 하이픈 규칙을 써서 공백 없는 긴 한글이 줄을 넘어간다
 * - 한글이 들어 있는 단어는 한글을 글자 단위로 나눠 하이픈 없이 줄바꿈되게 하되,
 *   단어 안의 숫자·영문·기호 구간은 한 덩어리로 둔다 (예: "1,234,567원" → "1,234,567" + "원")
 * - 한글이 없는 단어는 나누지 않는다 (영문·숫자·금액이 중간에서 끊기지 않게)
 * - Font.registerHyphenationCallback은 전역 설정이라 모든 PDF 문서에 적용된다
 */
export function splitWordForLineBreak(word: string): LineBreakPart[] {
  if (!HANGUL_PATTERN.test(word)) return [word]
  return (word.match(LINE_BREAK_UNIT) ?? [word]).map((part) => ({ string: part, hyphen: null }))
}

let registered = false

/** 글꼴·줄바꿈 콜백을 한 번만 등록 (렌더 함수 진입 시 호출) */
export function ensurePdfFonts() {
  if (registered) return
  Font.register({
    family: PDF_FONT_FAMILY,
    fonts: [
      { src: PDF_FONT_FILES.regular, fontWeight: 400 },
      { src: PDF_FONT_FILES.bold, fontWeight: 700 },
    ],
  })
  Font.registerHyphenationCallback(splitWordForLineBreak)
  registered = true
}
