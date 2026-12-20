import "server-only"

import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer"

import { ensurePdfFonts, PDF_FONT_FAMILY } from "@/lib/statements/pdf/fonts"
import { StatementDocument } from "@/lib/statements/pdf/statement-document"
import type { PaymentStatement } from "@/lib/statements/types"

// 서버 PDF 렌더 (F015)
// - T102 스파이크: 고정 한글 샘플 문서로 설치·글꼴·생성 시간을 확인 (renderSamplePdf)
// - T119: 내역서 문서 렌더(renderStatementPdf). 샘플은 T121에서 확인 라우트와 함께 정리
// - 문서 컴포넌트는 hook 없는 순수 함수로 둔다 (React 사본이 2개여도 문제없게)

const styles = StyleSheet.create({
  page: {
    fontFamily: PDF_FONT_FAMILY,
    fontSize: 11,
    padding: 48,
    lineHeight: 1.6,
  },
  title: { fontSize: 20, fontWeight: 700, marginBottom: 16 },
  row: { flexDirection: "row", borderBottom: "1pt solid #ddd", paddingVertical: 6 },
  label: { width: 110, color: "#555" },
  value: { flex: 1 },
  note: { marginTop: 20, fontSize: 9, color: "#666" },
})

// 한글·숫자·₩·괄호·영문·공백 없는 긴 한글을 섞은 확인용 항목
const SAMPLE_ROWS: ReadonlyArray<readonly [string, string]> = [
  ["제목", "2026년 12월 정산금 지급 (프로젝트 A)"],
  ["요청자", "홍길동"],
  ["수령처", "주식회사 한빛상사 (Hanbit Co., Ltd.)"],
  ["계좌", "국민 ***-1234"],
  ["금액", "₩1,234,567"],
  ["분류", "정산금"],
  ["지급 예정일", "2026-12-24"],
  ["처리일", "2026-12-20"],
  [
    "긴 문장",
    "공백없이아주길게이어지는한글문장이줄을넘지않고글자단위로자연스럽게줄바꿈되는지확인하기위한샘플문구입니다가나다라마바사아자차카타파하",
  ],
]

function SampleDocument() {
  return (
    <Document title="PDF 확인용 샘플" language="ko">
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>지급 내역서 (PDF 확인용 샘플)</Text>
        {SAMPLE_ROWS.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
        <Text style={styles.note}>
          한글 자모 ㄱㄴㄷ ㅏㅑㅓ · 기호 ※ “따옴표” ‘작은따옴표’ … — 라틴-1 © ® é ü
        </Text>
      </Page>
    </Document>
  )
}

/** 확인용 샘플 PDF (A4 1쪽) */
export async function renderSamplePdf(): Promise<Buffer> {
  ensurePdfFonts()
  return renderToBuffer(<SampleDocument />)
}

/** 지급 내역서 PDF (A4 1쪽) */
export async function renderStatementPdf(statement: PaymentStatement): Promise<Buffer> {
  ensurePdfFonts()
  return renderToBuffer(<StatementDocument statement={statement} />)
}
