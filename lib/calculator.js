/**
 * 한 달 비용 계산
 */
export function calcMonthCost({ orderCount, pricing, settlement = {} }) {
  const deliveryCost = orderCount * (pricing['택배비_소'] || 2250)
  const wms = pricing['WMS이용비'] || 30000

  const result = {
    '택배비': deliveryCost,
    'WMS이용비': wms,
  }

  const settlementKeys = ['보관비', '입고비', '검수비', '반출비', '스티커작업비', '합포비']
  for (const key of settlementKeys) {
    if (settlement[key]) result[key] = settlement[key]
  }

  const subtotal = Object.values(result).reduce((a, b) => a + b, 0)
  const tax = Math.round(subtotal * 0.1)

  result['소계'] = subtotal
  result['부가세'] = tax
  result['합계'] = subtotal + tax

  return result
}

/**
 * 다음달 예측
 */
export function predictNextMonth({ monthlyOrders, settlements, pricing }) {
  const months = Object.keys(monthlyOrders).sort()
  const recent = months.slice(-3)
  const avgOrders = recent.length > 0
    ? Math.round(recent.reduce((sum, m) => sum + monthlyOrders[m], 0) / recent.length)
    : 0

  const settlementMonths = Object.keys(settlements).sort()
  const avgSettlement = {}
  const costKeys = ['보관비', '입고비', '검수비', '반출비', '스티커작업비', '합포비']

  for (const key of costKeys) {
    const values = settlementMonths
      .map(m => settlements[m]?.[key] || 0)
      .filter(v => v > 0)
    if (values.length > 0) {
      avgSettlement[key] = Math.round(values.reduce((a, b) => a + b, 0) / values.length)
    }
  }

  const predicted = calcMonthCost({
    orderCount: avgOrders,
    pricing,
    settlement: avgSettlement,
  })

  return {
    predictedOrderCount: avgOrders,
    avgSettlement,
    ...predicted,
  }
}

/**
 * 매출 대비 물류비 비율
 */
export function calcRevenueRatio(logisticsCost, revenue) {
  if (!revenue || revenue === 0) return null
  return (logisticsCost / revenue) * 100
}

/**
 * 교차검증: 예측 vs 실제
 */
export function crossValidate(predicted, actual) {
  const diff = actual - predicted
  const errorRate = actual !== 0 ? Math.abs(diff / actual) * 100 : 0
  return {
    predicted,
    actual,
    diff,
    errorRate: Math.round(errorRate * 100) / 100,
    isHighError: errorRate > 10,
  }
}
