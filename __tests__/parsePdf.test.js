import { parseSettlementText } from '@/lib/parsePdf'

describe('parseSettlementText', () => {
  const sampleText = `3월 정산표
품 목 수량 단 가 금 액
3월 택배비용 - 소 10 2,250 22,500
3월 택배비용 - 중 - 2,550 0
3월 택배비용 - 대 2 3,000 6,000
3월 택배비용 - 특대 - 4,900 0
3월 택배비용 - 특대2 - 5,850 0
3월 택배비용 - 이형 - 0
(CJ) 반품 - 소 0 2,450 0
(CJ) 반품 - 중 0 2,750 0
제주도(도서산간) 0 3,000 0
보관비 31 18,000 558,000
입고비 26 3,000 78,000
검수비 100 0
반출비 1,000 0
스티커작업비 12 200 2,400
합포비 100 0
WMS이용비 1 30,000 30,000
부가세 69,690
총 계 766,590`

  test('parses month correctly', () => {
    const result = parseSettlementText(sampleText)
    expect(result.month).toBe(3)
  })

  test('parses 택배비 correctly', () => {
    const result = parseSettlementText(sampleText)
    expect(result.items['택배비']).toBe(28500)
  })

  test('parses 보관비 correctly', () => {
    const result = parseSettlementText(sampleText)
    expect(result.items['보관비']).toBe(558000)
  })

  test('parses 입고비 correctly', () => {
    const result = parseSettlementText(sampleText)
    expect(result.items['입고비']).toBe(78000)
  })

  test('parses WMS이용비 correctly', () => {
    const result = parseSettlementText(sampleText)
    expect(result.items['WMS이용비']).toBe(30000)
  })

  test('parses 스티커작업비 correctly', () => {
    const result = parseSettlementText(sampleText)
    expect(result.items['스티커작업비']).toBe(2400)
  })

  test('parses 부가세 correctly', () => {
    const result = parseSettlementText(sampleText)
    expect(result.items['부가세']).toBe(69690)
  })

  test('parses 총계 correctly', () => {
    const result = parseSettlementText(sampleText)
    expect(result.total).toBe(766590)
  })

  test('parses boxBreakdown correctly', () => {
    const result = parseSettlementText(sampleText)
    expect(result.boxBreakdown).toEqual({ '소': 10, '대': 2 })
  })

  test('boxBreakdown excludes zero-count sizes', () => {
    const result = parseSettlementText(sampleText)
    expect(result.boxBreakdown['중']).toBeUndefined()
    expect(result.boxBreakdown['특대']).toBeUndefined()
  })

  test('returns null for unparseable text', () => {
    const result = parseSettlementText('랜덤 텍스트')
    expect(result).toBeNull()
  })
})
