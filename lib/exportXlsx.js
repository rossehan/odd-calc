import * as XLSX from 'xlsx'

export function buildExportData({ months, monthlyData, crossValidation = {} }) {
  const costItems = ['택배비', '보관비', '입고비', '스티커작업비', '합포비', 'WMS이용비', '소계', '부가세', '합계']

  // Sheet 1: 월별 비용 분석
  const costSheet = [['항목', ...months]]
  for (const item of costItems) {
    costSheet.push([item, ...months.map(m => monthlyData[m]?.[item] || 0)])
  }

  // Sheet 2: 교차검증
  const validationSheet = [['월', '예측 택배비', '실제 택배비', '차이', '오차율(%)']]
  for (const m of months) {
    const cv = crossValidation[m]
    if (cv) validationSheet.push([m, cv.predicted, cv.actual, cv.diff, cv.errorRate])
  }

  // Sheet 3: 매출 대비 물류비
  const revenueSheet = [['월', '총 물류비', '총 매출', '물류비 비율(%)']]

  return { costSheet, validationSheet, revenueSheet }
}

export function exportToXlsx({ months, monthlyData, crossValidation }) {
  const { costSheet, validationSheet, revenueSheet } = buildExportData({ months, monthlyData, crossValidation })

  const wb = XLSX.utils.book_new()

  const ws1 = XLSX.utils.aoa_to_sheet(costSheet)
  XLSX.utils.book_append_sheet(wb, ws1, '월별 비용 분석')

  const ws2 = XLSX.utils.aoa_to_sheet(validationSheet)
  XLSX.utils.book_append_sheet(wb, ws2, '교차검증')

  const ws3 = XLSX.utils.aoa_to_sheet(revenueSheet)
  XLSX.utils.book_append_sheet(wb, ws3, '매출 대비 물류비')

  XLSX.writeFile(wb, `ODD_물류비_분석_${new Date().toISOString().slice(0, 10)}.xlsx`)
}
