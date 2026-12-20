import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer"

import { siteConfig } from "@/config/site"
import { formatCurrency, formatIsoDate } from "@/lib/format"
import { PDF_FONT_FAMILY } from "@/lib/statements/pdf/fonts"
import type { PaymentStatement } from "@/lib/statements/types"

// 지급 내역서 PDF 문서 (F015): 공개 페이지(T117)와 같은 항목만 담는다
// - PaymentStatement에는 메모·반려 사유·증빙·Notion 주소·페이지 id가 없으므로 본문·메타데이터에도 들어갈 수 없다
// - hook 없는 순수 컴포넌트 (서버 renderToBuffer 전용)
// - A4 1쪽 고정: 글자 크기는 고정, 행 높이는 내용에 따라 늘어나며 Page wrap={false}로 2쪽으로 넘기지 않는다

const EMPTY_VALUE = "-"
const ISSUED_NOTICE = `본 문서는 ${siteConfig.name}에서 자동 발급되었습니다.`

const styles = StyleSheet.create({
  page: {
    fontFamily: PDF_FONT_FAMILY,
    fontSize: 10.5,
    lineHeight: 1.6,
    paddingVertical: 56,
    paddingHorizontal: 52,
    color: "#111",
  },
  // 큰 글자는 페이지 lineHeight(1.6)를 물려받으면 줄 상자가 글자보다 작게 잡혀 아래 줄과 겹치므로 따로 지정
  heading: { fontSize: 22, fontWeight: 700, lineHeight: 1.4, marginBottom: 8 },
  title: { fontSize: 13, lineHeight: 1.5, marginBottom: 20, color: "#333" },
  table: { borderTop: "1pt solid #222", borderBottom: "1pt solid #222" },
  row: { flexDirection: "row", borderBottom: "0.5pt solid #ccc" },
  lastRow: { flexDirection: "row" },
  label: {
    width: 110,
    paddingVertical: 7,
    paddingHorizontal: 10,
    backgroundColor: "#f4f4f5",
    color: "#444",
  },
  value: { flex: 1, paddingVertical: 7, paddingHorizontal: 12 },
  amount: { fontWeight: 700 },
  footer: { marginTop: 24, fontSize: 9, color: "#555" },
  notice: { marginTop: 12, fontSize: 8.5, color: "#777" },
})

/** 내역서 표의 행 목록 (라벨, 값) — null·빈 값은 "-" */
export function toStatementRows(statement: PaymentStatement): ReadonlyArray<readonly [string, string]> {
  return [
    ["요청자", statement.requester || EMPTY_VALUE],
    ["수령처", statement.payee || EMPTY_VALUE],
    ["계좌", statement.account || EMPTY_VALUE],
    ["금액", statement.amount === null ? EMPTY_VALUE : formatCurrency(statement.amount)],
    ["분류", statement.category ?? EMPTY_VALUE],
    ["지급 예정일", statement.dueDate ? formatIsoDate(statement.dueDate) : EMPTY_VALUE],
    ["지급일", statement.paidDate ? formatIsoDate(statement.paidDate) : EMPTY_VALUE],
    ["상태", statement.statusLabel],
  ]
}

/** PDF 문서 제목 메타데이터 = 다운로드 파일명에서 확장자를 뺀 값 */
export function toPdfTitle(fileName: string) {
  return fileName.replace(/\.pdf$/i, "")
}

export function StatementDocument({ statement }: { statement: PaymentStatement }) {
  const rows = toStatementRows(statement)

  return (
    <Document
      title={toPdfTitle(statement.fileName)}
      author={siteConfig.name}
      creator={siteConfig.name}
      producer={siteConfig.name}
      language="ko"
    >
      <Page size="A4" style={styles.page} wrap={false}>
        <Text style={styles.heading}>지급 내역서</Text>
        <Text style={styles.title}>{statement.title || "(제목 없음)"}</Text>

        <View style={styles.table}>
          {rows.map(([label, value], index) => (
            <View key={label} style={index === rows.length - 1 ? styles.lastRow : styles.row}>
              <Text style={styles.label}>{label}</Text>
              <Text style={label === "금액" ? [styles.value, styles.amount] : styles.value}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <Text>발급 일시 {statement.issuedAt} (KST)</Text>
          <Text>링크 만료일 {formatIsoDate(statement.expiresAt)}</Text>
        </View>
        <Text style={styles.notice}>{ISSUED_NOTICE}</Text>
      </Page>
    </Document>
  )
}
