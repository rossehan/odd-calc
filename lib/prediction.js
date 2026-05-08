export function weightedAvgDaily(dailySummary) {
  const days = Object.keys(dailySummary).sort()
  const recent = days.slice(-7) // 최근 7일만
  if (recent.length === 0) return 0

  let weightedSum = 0
  let weightTotal = 0
  for (let i = 0; i < recent.length; i++) {
    const weight = i + 1 // oldest=1, newest=highest
    const count = dailySummary[recent[i]]?.orderCount || 0
    weightedSum += count * weight
    weightTotal += weight
  }
  return weightTotal > 0 ? weightedSum / weightTotal : 0
}

export function projectMonthEnd({ dailySummary, elapsedDays, totalDays }) {
  const days = Object.keys(dailySummary).sort()
  const currentOrders = days.reduce((sum, d) => sum + (dailySummary[d]?.orderCount || 0), 0)
  const remainingDays = totalDays - elapsedDays
  const dailyAvg = weightedAvgDaily(dailySummary)
  const projectedOrders = currentOrders + Math.round(dailyAvg * remainingDays)
  const progress = Math.round(elapsedDays / totalDays * 1000) / 10

  // Aggregate box distribution from actual data
  const boxDist = {}
  const productDist = {}
  let comboCount = 0
  for (const d of days) {
    const s = dailySummary[d]
    if (!s) continue
    for (const [box, cnt] of Object.entries(s.boxDist || {})) {
      boxDist[box] = (boxDist[box] || 0) + cnt
    }
    for (const [prod, cnt] of Object.entries(s.productDist || {})) {
      productDist[prod] = (productDist[prod] || 0) + cnt
    }
    comboCount += s.comboCount || 0
  }

  return {
    currentOrders,
    projectedOrders,
    elapsedDays,
    totalDays,
    progress,
    dailyAvg,
    boxDist,
    productDist,
    comboCount,
  }
}

export function updateCorrectionFactor({ prevFactor, predicted, actual, historyCount }) {
  if (!predicted || predicted === 0) return prevFactor
  const ratio = actual / predicted
  if (historyCount === 0) return ratio
  const alpha = 0.3
  return alpha * ratio + (1 - alpha) * prevFactor
}

export function calcConfidenceInterval(estimatedValue, history) {
  if (!history || history.length < 3) {
    return { min: estimatedValue, max: estimatedValue, hasInterval: false }
  }
  const errorRates = history.map(h => (h.actual - h.predicted) / h.predicted)
  const mean = errorRates.reduce((a, b) => a + b, 0) / errorRates.length
  const variance = errorRates.reduce((sum, e) => sum + (e - mean) ** 2, 0) / errorRates.length
  const stdDev = Math.sqrt(variance)

  return {
    min: Math.round(estimatedValue * (1 - stdDev)),
    max: Math.round(estimatedValue * (1 + stdDev)),
    hasInterval: true,
  }
}
