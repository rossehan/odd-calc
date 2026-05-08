/**
 * 한 달 비용 계산
 */
export function calcMonthCost({ orderCount, pricing, settlement = {}, boxRatios = null }) {
  let deliveryCost
  if (settlement['택배비']) {
    deliveryCost = settlement['택배비']
  } else if (boxRatios) {
    deliveryCost = 0
    for (const [size, ratio] of Object.entries(boxRatios)) {
      const count = Math.round(orderCount * ratio)
      deliveryCost += count * (pricing[`택배비_${size}`] || pricing['택배비_소'] || 2250)
    }
  } else {
    deliveryCost = orderCount * (pricing['택배비_소'] || 2250)
  }
  const wms = settlement['WMS이용비'] || pricing['WMS이용비'] || 30000
  const packagingCost = settlement['포장작업비'] || orderCount * (pricing['포장작업비'] || 0)

  const result = {
    '택배비': deliveryCost,
    '포장작업비': packagingCost,
    'WMS이용비': wms,
  }

  // 정산서 데이터가 있으면 사용, 없으면 단가 설정의 월 추정값 사용
  const estimateMap = {
    '보관비': '보관비_월추정',
    '입고비': '입고비_월추정',
    '스티커작업비': '스티커작업비_월추정',
  }
  for (const [key, estimateKey] of Object.entries(estimateMap)) {
    if (settlement[key]) {
      result[key] = settlement[key]
    } else if (pricing[estimateKey]) {
      result[key] = pricing[estimateKey]
    }
  }

  // 합포비: 정산서 or 건당 단가 × 주문수
  if (settlement['합포비']) {
    result['합포비'] = settlement['합포비']
  } else if (pricing['합포비_건당']) {
    result['합포비'] = orderCount * pricing['합포비_건당']
  }

  // 정산서에만 있는 항목
  for (const key of ['검수비', '반출비']) {
    if (settlement[key]) result[key] = settlement[key]
  }

  // 정산서에 합계가 있으면 그대로 사용
  if (settlement['합계']) {
    result['소계'] = settlement['소계'] || 0
    result['부가세'] = settlement['부가세'] || 0
    result['합계'] = settlement['합계']
    return result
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

  const boxRatios = calcBoxRatios(settlements)

  const predicted = calcMonthCost({
    orderCount: avgOrders,
    pricing,
    settlement: avgSettlement,
    boxRatios,
  })

  return {
    predictedOrderCount: avgOrders,
    avgSettlement,
    boxRatios,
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

/**
 * 당월 실시간 예측
 */
export function predictCurrentMonth({ currentOrders, elapsedDays, totalDays, pricing, boxRatios = null, settlement = {} }) {
  if (elapsedDays <= 0) elapsedDays = 1
  const projectedOrders = Math.round(currentOrders / elapsedDays * totalDays)
  const progress = Math.round(elapsedDays / totalDays * 1000) / 10

  const cost = calcMonthCost({
    orderCount: projectedOrders,
    pricing,
    settlement,
    boxRatios,
  })

  return {
    currentOrders,
    projectedOrders,
    elapsedDays,
    totalDays,
    progress,
    ...cost,
  }
}

/**
 * V2: 박스 분포 기반 비용 계산 + 보정계수
 */
export function calcMonthCostV2({
  orderCount, pricing, settlement = {}, boxDist = null,
  comboCount = 0, correctionFactors = {},
}) {
  // 택배비: 박스 분포 기반
  let deliveryCost
  if (settlement['택배비']) {
    deliveryCost = settlement['택배비']
  } else if (boxDist && Object.keys(boxDist).length > 0) {
    deliveryCost = 0
    for (const [size, count] of Object.entries(boxDist)) {
      deliveryCost += count * (pricing[`택배비_${size}`] || 2250)
    }
  } else {
    deliveryCost = orderCount * (pricing['택배비_소'] || 2250)
  }

  // 포장작업비
  const packagingCost = settlement['포장작업비'] || orderCount * (pricing['포장작업비'] || 0)

  // 합포비
  const comboCost = settlement['합포비'] || comboCount * (pricing['합포비_건당'] || 0)

  const result = {
    '택배비': deliveryCost,
    '포장작업비': packagingCost,
    '합포비': comboCost,
    'WMS이용비': pricing['WMS이용비'] || 30000,
  }

  // 보정계수 적용 대상: 보관비, 입고비, 스티커작업비
  const estimateMap = { '보관비': '보관비_월추정', '입고비': '입고비_월추정', '스티커작업비': '스티커작업비_월추정' }
  for (const [key, estimateKey] of Object.entries(estimateMap)) {
    if (settlement[key]) {
      result[key] = settlement[key]
    } else if (pricing[estimateKey]) {
      const factor = correctionFactors[key]?.factor || 1.0
      result[key] = Math.round(pricing[estimateKey] * factor)
    }
  }

  for (const key of ['검수비', '반출비']) {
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
 * 정산서의 boxBreakdown 데이터에서 평균 박스 비율 계산
 */
export function calcBoxRatios(settlements) {
  const ratioSums = {}
  let monthCount = 0

  for (const data of Object.values(settlements)) {
    if (!data.boxBreakdown) continue
    const total = Object.values(data.boxBreakdown).reduce((a, b) => a + b, 0)
    if (total === 0) continue
    monthCount++
    for (const [size, count] of Object.entries(data.boxBreakdown)) {
      ratioSums[size] = (ratioSums[size] || 0) + count / total
    }
  }

  if (monthCount === 0) return null

  const ratios = {}
  for (const [size, sum] of Object.entries(ratioSums)) {
    ratios[size] = sum / monthCount
  }
  return ratios
}
