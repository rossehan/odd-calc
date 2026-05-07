import { calcMonthCost, predictNextMonth, calcRevenueRatio, crossValidate, calcBoxRatios, predictCurrentMonth } from '@/lib/calculator'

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

  test('uses boxRatios for delivery cost when no settlement', () => {
    const result = calcMonthCost({
      orderCount: 100,
      pricing: { '택배비_소': 2250, '택배비_대': 3000, 'WMS이용비': 30000 },
      settlement: {},
      boxRatios: { '소': 0.8, '대': 0.2 },
    })
    // 소 80건 × 2250 = 180,000 + 대 20건 × 3000 = 60,000 = 240,000
    expect(result['택배비']).toBe(240000)
  })

  test('falls back to flat rate when no boxRatios', () => {
    const result = calcMonthCost({
      orderCount: 100,
      pricing: { '택배비_소': 2250, 'WMS이용비': 30000 },
    })
    expect(result['택배비']).toBe(225000)
  })

  test('settlement 택배비 overrides boxRatios calculation', () => {
    const result = calcMonthCost({
      orderCount: 100,
      pricing: { '택배비_소': 2250, 'WMS이용비': 30000 },
      settlement: { '택배비': 300000 },
      boxRatios: { '소': 0.8, '대': 0.2 },
    })
    expect(result['택배비']).toBe(300000)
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

describe('predictCurrentMonth', () => {
  test('extrapolates current month orders', () => {
    const result = predictCurrentMonth({
      currentOrders: 50,
      elapsedDays: 10,
      totalDays: 31,
      pricing: { '택배비_소': 2250, 'WMS이용비': 30000 },
      boxRatios: null,
    })
    expect(result.projectedOrders).toBe(155)
    expect(result.progress).toBeCloseTo(32.3, 0)
  })

  test('applies boxRatios to projected delivery cost', () => {
    const result = predictCurrentMonth({
      currentOrders: 50,
      elapsedDays: 10,
      totalDays: 31,
      pricing: { '택배비_소': 2250, '택배비_대': 3000, 'WMS이용비': 30000 },
      boxRatios: { '소': 0.8, '대': 0.2 },
    })
    expect(result.projectedOrders).toBe(155)
    expect(result['택배비']).toBeGreaterThan(0)
  })

  test('handles elapsedDays 0 gracefully', () => {
    const result = predictCurrentMonth({
      currentOrders: 0,
      elapsedDays: 0,
      totalDays: 31,
      pricing: { '택배비_소': 2250, 'WMS이용비': 30000 },
    })
    expect(result.projectedOrders).toBe(0)
  })
})

describe('calcBoxRatios', () => {
  test('computes average ratios from settlements with boxBreakdown', () => {
    const settlements = {
      '2026-03': { '택배비': 28500, boxBreakdown: { '소': 10, '대': 2 } },
      '2026-04': { '택배비': 45000, boxBreakdown: { '소': 18, '중': 2 } },
    }
    const ratios = calcBoxRatios(settlements)
    expect(ratios['소']).toBeCloseTo(0.867, 1)
    expect(ratios['대']).toBeCloseTo(0.083, 1)
    expect(ratios['중']).toBeCloseTo(0.05, 1)
  })

  test('returns null when no boxBreakdown data', () => {
    const settlements = {
      '2026-03': { '택배비': 28500 },
    }
    expect(calcBoxRatios(settlements)).toBeNull()
  })
})
