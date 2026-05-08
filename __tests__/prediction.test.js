import { weightedAvgDaily, projectMonthEnd, updateCorrectionFactor, calcConfidenceInterval } from '../lib/prediction'

describe('weightedAvgDaily', () => {
  test('7일 데이터 가중평균', () => {
    const daily = {
      '2026-05-01': { orderCount: 10 }, '2026-05-02': { orderCount: 12 },
      '2026-05-03': { orderCount: 8 },  '2026-05-04': { orderCount: 15 },
      '2026-05-05': { orderCount: 11 }, '2026-05-06': { orderCount: 13 },
      '2026-05-07': { orderCount: 14 },
    }
    const result = weightedAvgDaily(daily)
    // weights [1,2,3,4,5,6,7] applied to days 01~07 (sorted)
    // (10*1 + 12*2 + 8*3 + 15*4 + 11*5 + 13*6 + 14*7) / 28 = 349/28 ≈ 12.46
    expect(result).toBeCloseTo(12.46, 1)
  })
  test('3일 데이터만 있으면 3일 가중치 사용', () => {
    const daily = {
      '2026-05-01': { orderCount: 10 }, '2026-05-02': { orderCount: 12 },
      '2026-05-03': { orderCount: 8 },
    }
    const result = weightedAvgDaily(daily)
    // (10*1 + 12*2 + 8*3) / 6 = 58/6 ≈ 9.67
    expect(result).toBeCloseTo(9.67, 1)
  })
})

describe('projectMonthEnd', () => {
  test('15일 경과, 30일 총일수', () => {
    const dailySummary = {}
    for (let i = 1; i <= 15; i++) {
      dailySummary[`2026-04-${String(i).padStart(2,'0')}`] = { orderCount: 10 }
    }
    const result = projectMonthEnd({ dailySummary, elapsedDays: 15, totalDays: 30 })
    expect(result.currentOrders).toBe(150)
    expect(result.projectedOrders).toBeGreaterThan(150)
    expect(result.progress).toBeCloseTo(50, 0)
  })
})

describe('updateCorrectionFactor', () => {
  test('첫 번째 정산서 → 오차율 그대로', () => {
    const result = updateCorrectionFactor({ prevFactor: 1.0, predicted: 100000, actual: 115000, historyCount: 0 })
    expect(result).toBeCloseTo(1.15, 2)
  })
  test('EMA 적용 (alpha=0.3)', () => {
    const result = updateCorrectionFactor({ prevFactor: 1.10, predicted: 100000, actual: 120000, historyCount: 2 })
    // newFactor = 0.3 * (120000/100000) + 0.7 * 1.10 = 0.3*1.2 + 0.77 = 1.13
    expect(result).toBeCloseTo(1.13, 2)
  })
})

describe('calcConfidenceInterval', () => {
  test('정산서 3개 이상이면 신뢰구간 반환', () => {
    const history = [
      { predicted: 100, actual: 110 },
      { predicted: 100, actual: 95 },
      { predicted: 100, actual: 105 },
    ]
    const result = calcConfidenceInterval(750000, history)
    expect(result.min).toBeLessThan(750000)
    expect(result.max).toBeGreaterThan(750000)
    expect(result.hasInterval).toBe(true)
  })
  test('정산서 3개 미만이면 신뢰구간 없음', () => {
    const result = calcConfidenceInterval(750000, [{ predicted: 100, actual: 110 }])
    expect(result.hasInterval).toBe(false)
  })
})

describe('4월 예측 시나리오', () => {
  test('4/15 기준 4/30 예측 — 오차 15% 이내', () => {
    const dailySummary = {}
    for (let d = 1; d <= 15; d++) {
      dailySummary[`2026-04-${String(d).padStart(2,'0')}`] = {
        orderCount: 10, revenue: 150000,
        boxDist: { '소': 7, '중': 2, '대': 1 },
        productDist: { '5개입': 8, '30개입': 5 },
        comboCount: 3,
      }
    }
    const projection = projectMonthEnd({ dailySummary, elapsedDays: 15, totalDays: 30 })
    // 15일간 150건, 가중평균 ~10건/일, 남은 15일 → 예상 ~300건
    expect(projection.projectedOrders).toBeGreaterThanOrEqual(250)
    expect(projection.projectedOrders).toBeLessThanOrEqual(350)
  })
})
