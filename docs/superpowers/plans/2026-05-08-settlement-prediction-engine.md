# Settlement Prediction Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mid-month settlement cost prediction with weighted-average projection, per-item correction factors, and daily order tracking.

**Architecture:** Extend API routes to return daily summaries with box distribution, add prediction engine functions to calculator.js, store daily aggregates and correction factors in localStorage, and display via recharts charts.

**Tech Stack:** Next.js 16, React 19, recharts, Tailwind CSS, bcryptjs, undici

---

## File Structure

| File | Responsibility |
|------|---------------|
| `lib/boxRules.js` | **Create** — classifyProduct(), getBoxSize(), 합포 규칙 |
| `lib/prediction.js` | **Create** — 가중평균 투영, 보정계수 EMA, 신뢰구간 |
| `lib/calculator.js` | **Modify** — predictCurrentMonth를 prediction.js 호출로 교체, calcMonthCost에 박스 분포 기반 계산 추가 |
| `lib/storage.js` | **Modify** — dailyOrders, correctionFactors 저장/조회/정리 |
| `app/api/coupang-orders/route.js` | **Modify** — dailySummary 반환 |
| `app/api/naver-orders/route.js` | **Modify** — dailySummary 반환 |
| `context/AppContext.js` | **Modify** — dailyOrders, correctionFactors state/actions |
| `components/DailyOrderChart.js` | **Create** — 일별 주문 차트 |
| `components/HeroCard.js` | **Modify** — 신뢰구간 표시 |
| `components/Simulator.js` | **Modify** — 제품별 수량 입력 + 합포 계산 |
| `components/CrossValidation.js` | **Modify** — 보정계수 현황 표시 |
| `app/page.js` | **Modify** — 새 컴포넌트 연결, dailyOrders 흐름 |

---

## Task 1: 합포 규칙 모듈 (lib/boxRules.js)

**Files:**
- Create: `lib/boxRules.js`
- Test: `__tests__/boxRules.test.js`

- [ ] **Step 1: Write failing tests**

```js
// __tests__/boxRules.test.js
import { classifyProduct, getBoxSize, getBoxPrice, calcComboCount } from '../lib/boxRules'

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
    expect(calcComboCount(orders)).toBe(2) // totalQty >= 2인 건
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest __tests__/boxRules.test.js`
Expected: FAIL — module not found

- [ ] **Step 3: Implement boxRules.js**

```js
// lib/boxRules.js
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx jest __tests__/boxRules.test.js`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add lib/boxRules.js __tests__/boxRules.test.js
git commit -m "feat: add box size rules and product classification"
```

---

## Task 2: 예측 엔진 모듈 (lib/prediction.js)

**Files:**
- Create: `lib/prediction.js`
- Test: `__tests__/prediction.test.js`

- [ ] **Step 1: Write failing tests**

```js
// __tests__/prediction.test.js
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
    // (10*1 + 12*2 + 8*3 + 15*4 + 11*5 + 13*6 + 14*7) / 28 = 345/28 ≈ 12.32
    expect(result).toBeCloseTo(12.32, 1)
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest __tests__/prediction.test.js`
Expected: FAIL

- [ ] **Step 3: Implement prediction.js**

```js
// lib/prediction.js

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
  const dailyAvg = weightedAvgDaily(dailySummary, elapsedDays)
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx jest __tests__/prediction.test.js`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add lib/prediction.js __tests__/prediction.test.js
git commit -m "feat: add prediction engine with weighted avg and correction factors"
```

---

## Task 3: Storage 확장 (lib/storage.js)

**Files:**
- Modify: `lib/storage.js`
- Test: `__tests__/storage.test.js`

- [ ] **Step 1: Write failing tests**

Add to `__tests__/storage.test.js`:

```js
describe('dailyOrders', () => {
  test('setDailyOrders and getDailyOrders', () => {
    storage.setDailyOrders('2026-05', { '2026-05-01': { orderCount: 8 } })
    const result = storage.getDailyOrders()
    expect(result['2026-05']['2026-05-01'].orderCount).toBe(8)
  })
})

describe('correctionFactors', () => {
  test('setCorrectionFactors and getCorrectionFactors', () => {
    const factors = { '보관비': { factor: 1.15, history: [] } }
    storage.setCorrectionFactors(factors)
    expect(storage.getCorrectionFactors()['보관비'].factor).toBe(1.15)
  })
})
```

- [ ] **Step 2: Run to verify fail**

Run: `npx jest __tests__/storage.test.js`

- [ ] **Step 3: Add storage methods**

Add to `lib/storage.js` KEYS:
```js
DAILY_ORDERS: 'oddCalc_dailyOrders',
CORRECTION_FACTORS: 'oddCalc_corrections',
```

Add methods:
```js
getDailyOrders() {
  return getJson(KEYS.DAILY_ORDERS)
},
setDailyOrders(month, data) {
  const all = this.getDailyOrders()
  all[month] = data
  setJson(KEYS.DAILY_ORDERS, all)
},
getCorrectionFactors() {
  return getJson(KEYS.CORRECTION_FACTORS)
},
setCorrectionFactors(factors) {
  setJson(KEYS.CORRECTION_FACTORS, factors)
},
pruneOldDailyOrders() {
  const all = this.getDailyOrders()
  const cutoff = new Date()
  cutoff.setMonth(cutoff.getMonth() - 6)
  const cutoffKey = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}`
  for (const month of Object.keys(all)) {
    if (month < cutoffKey) {
      const days = all[month]
      let totalOrders = 0, totalRevenue = 0
      for (const d of Object.values(days)) {
        totalOrders += d.orderCount || 0
        totalRevenue += d.revenue || 0
      }
      all[month] = { _summary: { orderCount: totalOrders, revenue: totalRevenue } }
    }
  }
  setJson(KEYS.DAILY_ORDERS, all)
},
```

- [ ] **Step 4: Run tests**

Run: `npx jest __tests__/storage.test.js`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add lib/storage.js __tests__/storage.test.js
git commit -m "feat: add dailyOrders and correctionFactors storage"
```

---

## Task 4: AppContext 확장

**Files:**
- Modify: `context/AppContext.js`

- [ ] **Step 1: Add state and actions**

Add to `initialState`:
```js
dailyOrders: {},
correctionFactors: {},
```

Add to `reducer`:
```js
case 'SET_DAILY_ORDERS':
  storage.setDailyOrders(action.month, action.payload)
  return { ...state, dailyOrders: { ...state.dailyOrders, [action.month]: action.payload } }
case 'SET_CORRECTION_FACTORS':
  storage.setCorrectionFactors(action.payload)
  return { ...state, correctionFactors: action.payload }
case 'UPDATE_CORRECTION': {
  // 정산서 입력 시 보정계수 자동 업데이트
  // action: { month, item, predicted, actual }
  const { updateCorrectionFactor } = require('@/lib/prediction')
  const factors = { ...state.correctionFactors }
  const item = action.item
  const prev = factors[item] || { factor: 1.0, history: [] }
  const newFactor = updateCorrectionFactor({
    prevFactor: prev.factor,
    predicted: action.predicted,
    actual: action.actual,
    historyCount: prev.history.length,
  })
  factors[item] = {
    factor: newFactor,
    history: [...prev.history, { month: action.month, predicted: action.predicted, actual: action.actual }],
  }
  storage.setCorrectionFactors(factors)
  return { ...state, correctionFactors: factors }
}
```

Add to `INIT` payload:
```js
dailyOrders: storage.getDailyOrders(),
correctionFactors: storage.getCorrectionFactors(),
```

- [ ] **Step 2: Verify app still loads**

Run: `npm run dev`, open http://localhost:3000, verify no errors.

- [ ] **Step 3: Commit**

```bash
git add context/AppContext.js
git commit -m "feat: add dailyOrders and correctionFactors to AppContext"
```

---

## Task 5: calculator.js — 박스 분포 기반 비용 계산 + 보정계수 적용

**Files:**
- Modify: `lib/calculator.js`
- Test: `__tests__/calculator.test.js`

- [ ] **Step 1: Write failing tests**

```js
// __tests__/calculator.test.js
import { calcMonthCostV2 } from '../lib/calculator'

describe('calcMonthCostV2 (박스 분포 기반)', () => {
  const pricing = {
    '택배비_소': 2250, '택배비_중': 2550, '택배비_대': 3000, '택배비_특대': 4900,
    '포장작업비': 300, '합포비_건당': 500, 'WMS이용비': 30000,
    '보관비_월추정': 50000, '입고비_월추정': 30000, '스티커작업비_월추정': 10000,
  }

  test('박스 분포로 택배비 계산', () => {
    const result = calcMonthCostV2({
      orderCount: 10,
      pricing,
      boxDist: { '소': 5, '중': 3, '대': 2 },
      comboCount: 5,
    })
    // 택배비 = 5*2250 + 3*2550 + 2*3000 = 11250+7650+6000 = 24900
    expect(result['택배비']).toBe(24900)
    // 포장작업비 = 10 * 300 = 3000
    expect(result['포장작업비']).toBe(3000)
    // 합포비 = 5 * 500 = 2500
    expect(result['합포비']).toBe(2500)
    expect(result['WMS이용비']).toBe(30000)
  })

  test('보정계수 적용', () => {
    const correctionFactors = {
      '보관비': { factor: 1.15, history: [] },
      '입고비': { factor: 1.05, history: [] },
    }
    const result = calcMonthCostV2({
      orderCount: 10, pricing, boxDist: { '소': 10 },
      comboCount: 0, correctionFactors,
    })
    // 보관비 = 50000 * 1.15 = 57500
    expect(result['보관비']).toBe(57500)
    // 입고비 = 30000 * 1.05 = 31500
    expect(result['입고비']).toBe(31500)
  })

  test('정산서 실제값이 보정계수보다 우선', () => {
    const correctionFactors = { '보관비': { factor: 1.5, history: [] } }
    const result = calcMonthCostV2({
      orderCount: 10, pricing, boxDist: { '소': 10 },
      comboCount: 0, correctionFactors,
      settlement: { '보관비': 60000 },
    })
    expect(result['보관비']).toBe(60000) // 정산서 값 우선
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest __tests__/calculator.test.js`
Expected: FAIL — calcMonthCostV2 not defined

- [ ] **Step 3: Implement calcMonthCostV2 in calculator.js**

Add new function (기존 `calcMonthCost` 유지, 새 함수 추가):

```js
import { getBoxPrice } from '@/lib/boxRules'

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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx jest __tests__/calculator.test.js`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add lib/calculator.js __tests__/calculator.test.js
git commit -m "feat: add calcMonthCostV2 with box distribution and correction factors"
```

---

## Task 6: 쿠팡 API — dailySummary 반환 (구 Task 5)

**Files:**
- Modify: `app/api/coupang-orders/route.js`

- [ ] **Step 1: Update fetchCoupangDelivered to collect order details**

Change the allOrders.push to include date, items, totalQty:
```js
// Group by orderId
const orderMap = {}
// Inside loop:
const orderId = sheet.orderId
const date = toKstIsoString(new Date(sheet.orderedAt)).slice(0, 10)
if (!orderMap[orderId]) {
  orderMap[orderId] = { orderId, date, items: [], totalQty: 0, amount: 0 }
}
for (const item of sheet.orderItems || []) {
  const qty = Number(item.shippingCount) || 1
  orderMap[orderId].items.push({
    name: item.vendorItemName || '',
    qty,
    amount: Number(item.orderPrice) || 0,
  })
  orderMap[orderId].totalQty += qty
  orderMap[orderId].amount += Number(item.orderPrice) || 0
}
```

- [ ] **Step 2: Add buildDailySummary to response**

Import `buildDailySummary` from `@/lib/boxRules`. Add `dailySummary` to JSON response:
```js
import { buildDailySummary } from '@/lib/boxRules'
// ...
const orders = Object.values(orderMap)
const dailySummary = buildDailySummary(orders)
return NextResponse.json({
  success: true,
  month: `${year}-${String(month).padStart(2, '0')}`,
  orderCount: orders.length,
  revenue: orders.reduce((s, o) => s + o.amount, 0),
  dailySummary,
})
```

- [ ] **Step 3: Test manually**

Open: `http://localhost:3000/api/coupang-orders?year=2026&month=5`
Verify: response includes `dailySummary` with date keys, boxDist, productDist.

- [ ] **Step 4: Commit**

```bash
git add app/api/coupang-orders/route.js
git commit -m "feat: add dailySummary to coupang orders API"
```

---

## Task 7: 네이버 API — dailySummary 반환

**Files:**
- Modify: `app/api/naver-orders/route.js`

- [ ] **Step 1: Group by orderId and collect details**

After fetching order details, group by `productOrder.orderId` (fallback: `productOrder.ordererName + paymentDate`):
```js
const orderMap = {}
for (const item of detailData.data) {
  const po = item.productOrder
  const groupKey = po.orderId || `${po.ordererName}_${po.paymentDate}`
  const date = (po.paymentDate || '').slice(0, 10)
  if (!orderMap[groupKey]) {
    orderMap[groupKey] = { orderId: groupKey, date, items: [], totalQty: 0, amount: 0 }
  }
  const qty = po.quantity || 1
  orderMap[groupKey].items.push({
    name: po.productName || '',
    qty,
    amount: po.totalPaymentAmount || 0,
  })
  orderMap[groupKey].totalQty += qty
  orderMap[groupKey].amount += po.totalPaymentAmount || 0
}
```

- [ ] **Step 2: Add buildDailySummary to response**

Same pattern as coupang — import `buildDailySummary`, add to response.

- [ ] **Step 3: Test manually** (requires Naver API connection)

- [ ] **Step 4: Commit**

```bash
git add app/api/naver-orders/route.js
git commit -m "feat: add dailySummary to naver orders API"
```

---

## Task 8: page.js — dailyOrders 데이터 흐름 연결

**Files:**
- Modify: `app/page.js`

- [ ] **Step 1: Update fetchMonth to save dailySummary**

In `fetchMonth`, extract `dailySummary` from responses and return it:
```js
async function fetchMonth(year, month) {
  const [nRes, cRes] = await Promise.allSettled([...])
  // ... existing logic ...
  // Merge dailySummary from both
  const dailySummary = {}
  for (const src of [nRes, cRes]) {
    if (src.status === 'fulfilled' && src.value?.dailySummary) {
      for (const [date, data] of Object.entries(src.value.dailySummary)) {
        if (!dailySummary[date]) {
          dailySummary[date] = { orderCount: 0, revenue: 0, boxDist: {}, productDist: {}, comboCount: 0 }
        }
        const d = dailySummary[date]
        d.orderCount += data.orderCount || 0
        d.revenue += data.revenue || 0
        for (const [k, v] of Object.entries(data.boxDist || {})) d.boxDist[k] = (d.boxDist[k] || 0) + v
        for (const [k, v] of Object.entries(data.productDist || {})) d.productDist[k] = (d.productDist[k] || 0) + v
        d.comboCount += data.comboCount || 0
      }
    }
  }
  return { orders: totalOrders, revenue: totalRevenue, dailySummary, ...detail }
}
```

- [ ] **Step 2: Dispatch SET_DAILY_ORDERS in fetchAllMonths**

After `dispatch SET_API_ORDERS`, also dispatch:
```js
if (data.dailySummary) {
  dispatch({ type: 'SET_DAILY_ORDERS', month: key, payload: data.dailySummary })
}
```

- [ ] **Step 3: Replace predictCurrentMonth with prediction.js**

Import `projectMonthEnd` from `@/lib/prediction`. Update computed:
```js
const currentMonthDaily = state.dailyOrders[currentMonthKey] || {}
const currentMonthPrediction = projectMonthEnd({
  dailySummary: currentMonthDaily,
  elapsedDays,
  totalDays: totalDaysInMonth,
})
```

- [ ] **Step 4: Verify page loads with new data flow**

Run: `npm run dev`, refresh, check console for errors.

- [ ] **Step 5: Commit**

```bash
git add app/page.js
git commit -m "feat: connect dailyOrders flow and prediction engine to page"
```

---

## Task 9: DailyOrderChart 컴포넌트

**Files:**
- Create: `components/DailyOrderChart.js`

- [ ] **Step 1: Create component**

```js
'use client'
import { ComposedChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

export default function DailyOrderChart({ dailySummary, totalDays, monthLabel }) {
  if (!dailySummary || Object.keys(dailySummary).length === 0) return null

  const days = Object.keys(dailySummary).sort()
  const lastDay = days.length > 0 ? parseInt(days[days.length - 1].slice(-2)) : 0

  const data = []
  for (let d = 1; d <= totalDays; d++) {
    const dateKey = days.find(k => parseInt(k.slice(-2)) === d)
    const s = dateKey ? dailySummary[dateKey] : null
    const isPast = d <= lastDay
    data.push({
      day: d,
      '5개입': isPast ? (s?.productDist?.['5개입'] || 0) : null,
      '30개입': isPast ? (s?.productDist?.['30개입'] || 0) : null,
      '5개입_예측': !isPast ? (s?.productDist?.['5개입'] || 0) : null,
      '30개입_예측': !isPast ? (s?.productDist?.['30개입'] || 0) : null,
    })
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border p-5">
      <h2 className="font-bold text-gray-900 mb-1">일별 주문</h2>
      <p className="text-xs text-gray-400 mb-3">{monthLabel}</p>
      <ResponsiveContainer width="100%" height={250}>
        <ComposedChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#9ca3af' }} />
          <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="5개입" stackId="actual" fill="#2563eb" radius={[2,2,0,0]} />
          <Bar dataKey="30개입" stackId="actual" fill="#7c3aed" radius={[2,2,0,0]} />
          <Bar dataKey="5개입_예측" stackId="forecast" fill="#2563eb" opacity={0.3} radius={[2,2,0,0]} />
          <Bar dataKey="30개입_예측" stackId="forecast" fill="#7c3aed" opacity={0.3} radius={[2,2,0,0]} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
```

- [ ] **Step 2: Add to page.js**

Import and render below MonthlyChart:
```js
import DailyOrderChart from '@/components/DailyOrderChart'
// In JSX:
<DailyOrderChart
  dailySummary={state.dailyOrders[computed.currentMonthKey]}
  totalDays={new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()}
  monthLabel={computed.currentMonthKey}
/>
```

- [ ] **Step 3: Verify visually**

Open http://localhost:3000 and check chart renders.

- [ ] **Step 4: Commit**

```bash
git add components/DailyOrderChart.js app/page.js
git commit -m "feat: add daily order chart with product breakdown"
```

---

## Task 10: HeroCard — 신뢰구간 표시

**Files:**
- Modify: `components/HeroCard.js`

- [ ] **Step 1: Add confidence interval props**

```js
export default function HeroCard({ amount, monthLabel, progress, subText, confidence }) {
  // ... existing ...
  {confidence?.hasInterval && (
    <p className="text-gray-500 text-xs mt-1">
      예상 범위: {confidence.min.toLocaleString()}원 ~ {confidence.max.toLocaleString()}원
    </p>
  )}
```

- [ ] **Step 2: Pass confidence from page.js**

In page.js computed section, after `currentMonthPrediction`:
```js
import { calcConfidenceInterval } from '@/lib/prediction'
// ...inside computed:
// 보정계수 history 중 가장 긴 것 사용
const allHistories = Object.values(state.correctionFactors).flatMap(f => f.history || [])
const confidence = calcConfidenceInterval(
  currentMonthPrediction['합계'] || currentMonthCost?.['합계'] || 0,
  allHistories,
)
// return에 추가:
return { ...existing, confidence }
```

In JSX:
```js
<HeroCard
  amount={computed.currentMonthPrediction['합계']}
  monthLabel={`${computed.currentMonthKey} 예상 물류비`}
  progress={computed.currentMonthPrediction.progress}
  subText={`현재 ${computed.currentMonthPrediction.currentOrders}건 → 월말 예상 ${computed.currentMonthPrediction.projectedOrders}건`}
  confidence={computed.confidence}
/>
```

- [ ] **Step 3: Verify visually**

- [ ] **Step 4: Commit**

```bash
git add components/HeroCard.js app/page.js
git commit -m "feat: add confidence interval to HeroCard"
```

---

## Task 11: Simulator — 제품별 수량 입력

**Files:**
- Modify: `components/Simulator.js`

- [ ] **Step 1: Rewrite Simulator with product-level inputs**

Replace the entire component:

```js
'use client'
import { useState, useMemo } from 'react'
import { getBoxSize } from '@/lib/boxRules'
import { calcMonthCostV2 } from '@/lib/calculator'

export default function Simulator({ pricing, baseOrders }) {
  const [qty5, setQty5] = useState(Math.round((baseOrders || 100) * 0.6))
  const [qty30, setQty30] = useState(Math.round((baseOrders || 100) * 0.4))

  const { result, boxDist, totalOrders, comboCount } = useMemo(() => {
    // 각 주문이 1개씩이라고 가정 (기본), 합포 시뮬레이션은 비율 입력으로
    const totalOrders = qty5 + qty30
    // 단순 모델: 각 주문은 1개 = 소 박스
    const boxDist = { '소': totalOrders }
    const comboCount = 0

    const result = calcMonthCostV2({
      orderCount: totalOrders, pricing, boxDist, comboCount,
    })
    return { result, boxDist, totalOrders, comboCount }
  }, [qty5, qty30, pricing])

  return (
    <div className="bg-white rounded-xl border p-6 space-y-6">
      <h2 className="text-lg font-bold text-gray-900">What-if 시뮬레이터</h2>
      <p className="text-sm text-gray-500">제품별 주문 수를 입력하여 예상 물류비를 확인하세요.</p>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">5개입</label>
          <input
            type="number" min="0" max="9999" value={qty5}
            onChange={e => setQty5(Math.max(0, parseInt(e.target.value) || 0))}
            className="w-full border rounded-lg px-3 py-2 text-lg font-bold text-blue-600 text-center"
          />
          <span className="text-xs text-gray-400">건</span>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">30개입</label>
          <input
            type="number" min="0" max="9999" value={qty30}
            onChange={e => setQty30(Math.max(0, parseInt(e.target.value) || 0))}
            className="w-full border rounded-lg px-3 py-2 text-lg font-bold text-purple-600 text-center"
          />
          <span className="text-xs text-gray-400">건</span>
        </div>
      </div>

      <div className="bg-gray-50 rounded-lg p-4 text-center">
        <p className="text-sm text-gray-500">예상 물류비 (VAT 포함)</p>
        <p className="text-3xl font-extrabold text-gray-900 mt-1">
          {(result['합계'] || 0).toLocaleString()}원
        </p>
        <p className="text-sm text-gray-400 mt-1">
          총 {totalOrders}건 · 건당 {totalOrders > 0 ? Math.round(result['합계'] / totalOrders).toLocaleString() : 0}원
        </p>
      </div>

      <div>
        <h3 className="text-sm font-medium text-gray-700 mb-3">비용 내역</h3>
        <table className="w-full text-sm">
          <tbody>
            {Object.entries(result)
              .filter(([k]) => !['소계', '부가세'].includes(k))
              .map(([key, val]) => (
                <tr key={key} className={key === '합계' ? 'font-bold border-t-2' : 'border-b border-gray-100'}>
                  <td className="py-2 text-gray-600">{key}</td>
                  <td className="py-2 text-right text-gray-900">{val.toLocaleString()}원</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Update page.js — remove boxRatios prop from Simulator**

```js
<Simulator
  pricing={state.pricing}
  baseOrders={computed.currentMonthPrediction?.projectedOrders || 100}
/>
```

- [ ] **Step 3: Verify visually**

- [ ] **Step 4: Commit**

```bash
git add components/Simulator.js app/page.js
git commit -m "feat: add product-level quantity inputs to simulator"
```

---

## Task 12: CrossValidation — 보정계수 + 예측 vs 실제 비교

**Files:**
- Modify: `components/CrossValidation.js`

- [ ] **Step 1: Add correction factors + predicted vs actual table**

Below existing table, add two sections:

```js
{/* 보정 계수 현황 */}
{correctionFactors && Object.keys(correctionFactors).length > 0 && (
  <div className="mt-4 p-3 bg-gray-50 rounded-lg">
    <h4 className="text-sm font-medium text-gray-700 mb-2">보정 계수</h4>
    {Object.entries(correctionFactors).map(([key, data]) => (
      <div key={key} className="flex justify-between text-sm">
        <span className="text-gray-600">{key}</span>
        <span className="font-medium">{data.factor > 1 ? '+' : ''}{((data.factor - 1) * 100).toFixed(1)}%</span>
      </div>
    ))}
  </div>
)}

{/* 예측 vs 실제 비교 테이블 */}
{correctionFactors && Object.values(correctionFactors).some(f => f.history?.length > 0) && (
  <div className="mt-4">
    <h4 className="text-sm font-medium text-gray-700 mb-2">항목별 예측 vs 실제</h4>
    <table className="w-full text-sm">
      <thead>
        <tr className="text-gray-500 border-b">
          <th className="text-left py-1">항목</th>
          <th className="text-right py-1">월</th>
          <th className="text-right py-1">예측</th>
          <th className="text-right py-1">실제</th>
          <th className="text-right py-1">오차</th>
        </tr>
      </thead>
      <tbody>
        {Object.entries(correctionFactors).flatMap(([item, data]) =>
          (data.history || []).map((h, i) => {
            const errorPct = h.predicted > 0 ? ((h.actual - h.predicted) / h.predicted * 100).toFixed(1) : '-'
            return (
              <tr key={`${item}-${i}`} className="border-b border-gray-100">
                <td className="py-1 text-gray-600">{item}</td>
                <td className="py-1 text-right text-gray-500">{h.month}</td>
                <td className="py-1 text-right">{h.predicted?.toLocaleString()}</td>
                <td className="py-1 text-right">{h.actual?.toLocaleString()}</td>
                <td className={`py-1 text-right font-medium ${Number(errorPct) > 0 ? 'text-red-500' : 'text-green-500'}`}>
                  {errorPct}%
                </td>
              </tr>
            )
          })
        )}
      </tbody>
    </table>
  </div>
)}
```

- [ ] **Step 2: Pass correctionFactors from page.js**

```js
<CrossValidation
  monthlyPredicted={computed.monthlyPredicted}
  monthlyActual={computed.monthlyActual}
  months={computed.months}
  correctionFactors={state.correctionFactors}
/>
```

- [ ] **Step 3: Commit**

```bash
git add components/CrossValidation.js app/page.js
git commit -m "feat: display correction factors and predicted vs actual in cross validation"
```

---

## Task 13: 통합 테스트 — 4월 검증

**Files:**
- Test: `__tests__/prediction.test.js` (추가)

- [ ] **Step 1: Write 4월 시나리오 테스트**

```js
describe('4월 예측 시나리오', () => {
  test('4/15 기준 4/30 예측 — 오차 15% 이내', () => {
    // Mock: 4/1~4/15 일별 10건씩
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
```

- [ ] **Step 2: Run and verify**

Run: `npx jest __tests__/prediction.test.js`
Expected: ALL PASS

- [ ] **Step 3: Commit**

```bash
git add __tests__/prediction.test.js
git commit -m "test: add April scenario integration test"
```

---

## Task 14: 최종 정리 + 배포

- [ ] **Step 1: Run all tests**

Run: `npx jest`
Expected: ALL PASS

- [ ] **Step 2: Build check**

Run: `npm run build`
Expected: no errors

- [ ] **Step 3: Manual smoke test**

- 온보딩 완료 → 대시보드 로드
- 새로고침 → API 데이터 조회 → 일별 차트 표시
- 시뮬레이터에서 5개입/30개입 수량 입력
- HeroCard에 예상 정산비 표시

- [ ] **Step 4: Commit all remaining changes**

- [ ] **Step 5: Deploy**

```bash
cd C:\Users\admin\Desktop\rossehan-projects\odd-calc
npx vercel --prod
```
