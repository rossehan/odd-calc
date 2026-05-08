import { classifyProduct, getBoxSize, getBoxPrice, calcComboCount, buildDailySummary } from '../lib/boxRules'

describe('classifyProduct', () => {
  test('30개입 상품 분류', () => {
    expect(classifyProduct('ODD 종합비타민 30개입')).toBe('30개입')
    expect(classifyProduct('ODD 30정 세트')).toBe('30개입')
  })
  test('기본값은 5개입', () => {
    expect(classifyProduct('ODD 종합비타민 5개입')).toBe('5개입')
    expect(classifyProduct('ODD 비타민')).toBe('5개입')
  })
})

describe('getBoxSize', () => {
  test('1개 → 소', () => expect(getBoxSize(1)).toBe('소'))
  test('2개 → 중', () => expect(getBoxSize(2)).toBe('중'))
  test('5개 → 대', () => expect(getBoxSize(5)).toBe('대'))
  test('10개 → 특대', () => expect(getBoxSize(10)).toBe('특대'))
  test('15개 → 특대', () => expect(getBoxSize(15)).toBe('특대'))
})

describe('getBoxPrice', () => {
  const pricing = { '택배비_소': 2250, '택배비_중': 2550, '택배비_대': 3000, '택배비_특대': 4900 }
  test('소 박스 가격', () => expect(getBoxPrice('소', pricing)).toBe(2250))
  test('대 박스 가격', () => expect(getBoxPrice('대', pricing)).toBe(3000))
})

describe('calcComboCount', () => {
  test('합포 건수 계산', () => {
    const orders = [
      { totalQty: 1 }, { totalQty: 2 }, { totalQty: 3 }, { totalQty: 1 }
    ]
    expect(calcComboCount(orders)).toBe(2)
  })
})

describe('buildDailySummary', () => {
  test('여러 주문을 일별로 집계', () => {
    const orders = [
      { date: '2026-05-01', totalQty: 1, amount: 10000, items: [{ name: 'ODD 5개입', qty: 1 }] },
      { date: '2026-05-01', totalQty: 2, amount: 20000, items: [{ name: 'ODD 30개입', qty: 2 }] },
      { date: '2026-05-02', totalQty: 1, amount: 15000, items: [{ name: 'ODD 비타민', qty: 1 }] },
    ]
    const result = buildDailySummary(orders)
    expect(result['2026-05-01'].orderCount).toBe(2)
    expect(result['2026-05-01'].revenue).toBe(30000)
    expect(result['2026-05-01'].boxDist['소']).toBe(1)
    expect(result['2026-05-01'].boxDist['중']).toBe(1)
    expect(result['2026-05-01'].comboCount).toBe(1)
    expect(result['2026-05-01'].productDist['5개입']).toBe(1)
    expect(result['2026-05-01'].productDist['30개입']).toBe(2)
    expect(result['2026-05-02'].orderCount).toBe(1)
  })
  test('빈 주문 배열', () => {
    expect(buildDailySummary([])).toEqual({})
  })
})
