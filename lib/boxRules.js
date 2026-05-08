const DEFAULT_PRODUCT_KEYWORDS = {
  '30개입': ['30개입', '30정'],
}

export function classifyProduct(productName, keywords = DEFAULT_PRODUCT_KEYWORDS) {
  if (!productName) return '5개입'
  for (const [type, kws] of Object.entries(keywords)) {
    if (kws.some(kw => productName.includes(kw))) return type
  }
  return '5개입'
}

export function getBoxSize(totalQty) {
  if (totalQty >= 10) return '특대'
  if (totalQty >= 3) return '대'
  if (totalQty >= 2) return '중'
  return '소'
}

export function getBoxPrice(boxSize, pricing) {
  return pricing[`택배비_${boxSize}`] || pricing['택배비_소'] || 2250
}

export function calcComboCount(orders) {
  return orders.filter(o => o.totalQty >= 2).length
}

export function buildDailySummary(orders) {
  const daily = {}
  for (const order of orders) {
    const date = order.date
    if (!daily[date]) {
      daily[date] = { orderCount: 0, revenue: 0, boxDist: {}, productDist: {}, comboCount: 0 }
    }
    const d = daily[date]
    d.orderCount++
    d.revenue += order.amount || 0
    const box = getBoxSize(order.totalQty)
    d.boxDist[box] = (d.boxDist[box] || 0) + 1
    if (order.totalQty >= 2) d.comboCount++
    for (const item of (order.items || [])) {
      const type = classifyProduct(item.name)
      d.productDist[type] = (d.productDist[type] || 0) + item.qty
    }
  }
  return daily
}
