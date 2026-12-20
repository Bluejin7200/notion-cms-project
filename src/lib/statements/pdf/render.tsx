import "server-only"

import { renderToBuffer } from "@react-pdf/renderer"

import { ensurePdfFonts } from "@/lib/statements/pdf/fonts"
import { StatementDocument } from "@/lib/statements/pdf/statement-document"
import type { PaymentStatement } from "@/lib/statements/types"

// 서버 PDF 렌더 (F015)
// - 글꼴 등록(ensurePdfFonts)은 첫 렌더 때 한 번만 (T102 스파이크로 확인한 방식)
// - 문서 모양은 statement-document.tsx (T119)
// - 문서 컴포넌트는 hook 없는 순수 함수로 둔다 (React 사본이 2개여도 문제없게)

/** 지급 내역서 PDF (A4 1쪽) */
export async function renderStatementPdf(statement: PaymentStatement): Promise<Buffer> {
  ensurePdfFonts()
  return renderToBuffer(<StatementDocument statement={statement} />)
}
