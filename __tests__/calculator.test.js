import { calcMonthCost, predictNextMonth, calcRevenueRatio, crossValidate } from '@/lib/calculator'

describe('calcMonthCost', () => {
  test('calculates delivery cost from order count', () => {
    const result = calcMonthCost({
      orderCount: 10,
      pricing: { '택배비_소': 2250 },
    })
    expect(result['택배비']).toBe(22500)
  })

  test('includes settlement items', () => {
    const result = calcMonthCost({
      orderCount: 10,
      pricing: { '택배비_소': 2250 },
      settlement: { '보관비': 558000, '입고비': 78000 },
    })
    expect(result['보관비']).toBe(558000)
    expect(result['입고비']).toBe(78000)
  })

  test('calculates subtotal and tax', () => {
    const result = calcMonthCost({
      orderCount: 10,
      pricing: { '택배비_소': 2250, 'WMS이용비': 30000 },
      settlement: { '보관비': 558000, '입고비': 78000 },
    })
    const subtotal = 22500 + 558000 + 78000 + 30000
    expect(result['소계']).toBe(subtotal)
    expect(result['부가세']).toBe(Math.round(subtotal * 0.1))
    expect(result['합계']).toBe(subtotal + Math.round(subtotal * 0.1))
  })
})

describe('predictNextMonth', () => {
  test('uses 3-month moving average for order count', () => {
    const monthlyOrders = { '2026-01': 100, '2026-02': 120, '2026-03': 140 }
    const result = predictNextMonth({
      monthlyOrders,
      settlements: {
        '2026-01': { '보관비': 500000 },
        '2026-02': { '보관비': 550000 },
        '2026-03': { '보관비': 558000 },
      },
      pricing: { '택배비_소': 2250, 'WMS이용비': 30000 },
    })
    expect(result.predictedOrderCount).toBe(120)
  })

  test('uses available data when less than 3 months', () => {
    const monthlyOrders = { '2026-03': 140 }
    const result = predictNextMonth({
      monthlyOrders,
      settlements: {},
      pricing: { '택배비_소': 2250, 'WMS이용비': 30000 },
    })
    expect(result.predictedOrderCount).toBe(140)
  })
})

describe('calcRevenueRatio', () => {
  test('calculates logistics cost as percentage of revenue', () => {
    const ratio = calcRevenueRatio(766590, 10000000)
    expect(ratio).toBeCloseTo(7.67, 1)
  })

  test('returns null when revenue is 0', () => {
    expect(calcRevenueRatio(766590, 0)).toBeNull()
  })
})

describe('crossValidate', () => {
  test('calculates error between predicted and actual', () => {
    const result = crossValidate(27000, 28500)
    expect(result.diff).toBe(1500)
    expect(result.errorRate).toBeCloseTo(5.26, 1)
  })

  test('flags high error rate', () => {
    const result = crossValidate(20000, 28500)
    expect(result.isHighError).toBe(true)
  })
})
