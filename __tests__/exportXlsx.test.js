import { buildExportData } from '@/lib/exportXlsx'

describe('buildExportData', () => {
  const months = ['2026-01', '2026-02', '2026-03']
  const monthlyData = {
    '2026-01': { '택배비': 100000, '보관비': 50000, '입고비': 0, '스티커작업비': 0, '합포비': 0, 'WMS이용비': 30000, '소계': 180000, '부가세': 18000, '합계': 198000 },
    '2026-02': { '택배비': 120000, '보관비': 55000, '입고비': 0, '스티커작업비': 0, '합포비': 0, 'WMS이용비': 30000, '소계': 205000, '부가세': 20500, '합계': 225500 },
    '2026-03': { '택배비': 90000, '보관비': 48000, '입고비': 0, '스티커작업비': 0, '합포비': 0, 'WMS이용비': 30000, '소계': 168000, '부가세': 16800, '합계': 184800 },
  }

  test('costSheet에 헤더와 모든 비용 항목이 포함됨', () => {
    const { costSheet } = buildExportData({ months, monthlyData })
    expect(costSheet[0]).toEqual(['항목', '2026-01', '2026-02', '2026-03'])
    expect(costSheet.length).toBe(10) // header + 9 items
    expect(costSheet[1][0]).toBe('택배비')
    expect(costSheet[1][1]).toBe(100000)
  })

  test('validationSheet에 교차검증 데이터가 포함됨', () => {
    const crossValidation = {
      '2026-01': { predicted: 100000, actual: 95000, diff: -5000, errorRate: 5.26 },
    }
    const { validationSheet } = buildExportData({ months, monthlyData, crossValidation })
    expect(validationSheet[0]).toEqual(['월', '예측 택배비', '실제 택배비', '차이', '오차율(%)'])
    expect(validationSheet[1]).toEqual(['2026-01', 100000, 95000, -5000, 5.26])
  })

  test('교차검증 데이터가 없으면 헤더만 존재', () => {
    const { validationSheet } = buildExportData({ months, monthlyData })
    expect(validationSheet.length).toBe(1)
  })

  test('revenueSheet 헤더가 올바름', () => {
    const { revenueSheet } = buildExportData({ months, monthlyData })
    expect(revenueSheet[0]).toEqual(['월', '총 물류비', '총 매출', '물류비 비율(%)'])
  })

  test('빈 데이터에도 오류 없이 실행됨', () => {
    const { costSheet, validationSheet, revenueSheet } = buildExportData({ months: [], monthlyData: {} })
    expect(costSheet[0]).toEqual(['항목'])
    expect(validationSheet.length).toBe(1)
    expect(revenueSheet.length).toBe(1)
  })
})
