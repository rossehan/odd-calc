# ODD Calc 고도화: 박스 믹스 기반 예측 + 시뮬레이터

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 정산서의 박스 사이즈별 건수 데이터를 활용해 예측 정확도를 높이고, 당월 실시간 예측과 What-if 시뮬레이터를 추가한다.

**Architecture:** parsePdf에서 박스별 건수를 추출 → settlement에 boxBreakdown 저장 → calculator가 과거 비율을 학습해 예측 → 당월 실시간 예측 → 시뮬레이터에서 What-if 분석. 기존 정산서가 없는 월은 기존 방식(소 단가)으로 폴백.

**Tech Stack:** Next.js 16, React 19, localStorage, Jest

---

## 파일 구조

### 수정 파일
- `lib/parsePdf.js` — 박스별 건수 추출 추가
- `app/api/parse-settlement/route.js` — 서버 파서도 동일하게 수정
- `lib/calculator.js` — boxRatios 기반 예측, 당월 예측 함수 추가
- `lib/storage.js` — DEFAULT_PRICING에 박스 사이즈별 단가 추가
- `context/AppContext.js` — boxBreakdown 포함된 settlement 저장 (변경 불필요, 이미 자유형 객체)
- `app/page.js` — 당월 예측 표시, 시뮬레이터 탭 추가
- `components/HeroCard.js` — 진행률 바, 당월/다음달 토글
- `components/SettingsPanel.js` — PricingEditor에 박스 단가 추가

### 신규 파일
- `components/Simulator.js` — What-if 시뮬레이터 UI

### 테스트 파일
- `__tests__/parsePdf.test.js` — 박스별 건수 추출 테스트 추가
- `__tests__/calculator.test.js` — boxRatios 계산, 당월 예측 테스트 추가

---

## Phase 1: 박스 믹스 기반 정확한 계산

### Task 1: parsePdf 박스별 건수 추출

**Files:**
- Modify: `lib/parsePdf.js:31-84`
- Modify: `__tests__/parsePdf.test.js`

정산서 텍스트 예시:
```
3월 택배비용 - 소 10 2,250 22,500
3월 택배비용 - 중 - 2,550 0
3월 택배비용 - 대 2 3,000 6,000
```

- [ ] **Step 1: 박스별 건수 추출 테스트 작성**

`__tests__/parsePdf.test.js`에 추가:

```js
test('parses boxBreakdown correctly', () => {
  const result = parseSettlementText(sampleText)
  expect(result.boxBreakdown).toEqual({ '소': 10, '대': 2 })
})

test('boxBreakdown excludes zero-count sizes', () => {
  const result = parseSettlementText(sampleText)
  expect(result.boxBreakdown['중']).toBeUndefined()
  expect(result.boxBreakdown['특대']).toBeUndefined()
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx jest __tests__/parsePdf.test.js --verbose`
Expected: FAIL — `boxBreakdown` is undefined

- [ ] **Step 3: parsePdf.js에 박스별 건수 추출 구현**

`lib/parsePdf.js`의 `parseSettlementText` 함수에서 `taxiTotal` 누적 로직 옆에 `boxBreakdown` 추출 추가:

```js
// 기존 변수 옆에 추가
const boxBreakdown = {}

// 기존 택배비용 매칭 블록 수정
if (line.match(/택배비용/)) {
  taxiTotal += extractAmount(line)
  // 박스 사이즈별 건수 추출
  const boxMatch = line.match(/택배비용\s*-\s*(소|중|대|특대2|특대|이형)/)
  if (boxMatch) {
    const size = boxMatch[1]
    // 수량은 사이즈명 뒤 첫 번째 숫자 또는 '-'
    const afterSize = line.slice(line.indexOf(boxMatch[0]) + boxMatch[0].length)
    const countMatch = afterSize.match(/^\s+(\d+)/)
    const count = countMatch ? parseInt(countMatch[1]) : 0
    if (count > 0) {
      boxBreakdown[size] = count
    }
  }
}

// 반환문에 추가 (return 직전)
const result = { month, items, total }
if (Object.keys(boxBreakdown).length > 0) {
  result.boxBreakdown = boxBreakdown
}
return result
```

주의: `특대2`를 `특대`보다 먼저 매칭해야 함 (regex에서 `특대2|특대` 순서).

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx jest __tests__/parsePdf.test.js --verbose`
Expected: ALL PASS

- [ ] **Step 5: 커밋**

```bash
git add lib/parsePdf.js __tests__/parsePdf.test.js
git commit -m "feat: extract box size breakdown from settlement PDF"
```

---

### Task 2: 서버 파서 동기화

**Files:**
- Modify: `app/api/parse-settlement/route.js:8-70`

서버의 `parseSettlementText`는 `lib/parsePdf.js`와 동일한 로직의 복사본이다. 박스별 건수 추출을 동일하게 반영한다.

- [ ] **Step 1: route.js의 parseSettlementText에 동일한 박스별 건수 추출 로직 추가**

Task 1 Step 3과 동일한 변경을 `app/api/parse-settlement/route.js:33-61`에 적용:
- `boxBreakdown` 객체 추가
- `택배비용` 매칭 블록에 사이즈/건수 추출
- 반환 객체에 `boxBreakdown` 포함

- [ ] **Step 2: 기존 테스트 깨지지 않았는지 확인**

Run: `npx jest --verbose`
Expected: ALL PASS

- [ ] **Step 3: 커밋**

```bash
git add app/api/parse-settlement/route.js
git commit -m "feat: sync server parser with box breakdown extraction"
```

---

### Task 3: 단가 설정에 박스 사이즈별 가격 추가

**Files:**
- Modify: `lib/storage.js:11-18`
- Modify: `components/SettingsPanel.js` (PricingEditor 부분)

- [ ] **Step 1: storage.js DEFAULT_PRICING 확장**

`lib/storage.js`의 `DEFAULT_PRICING`을 수정:

```js
const DEFAULT_PRICING = {
  '택배비_소': 2250,
  '택배비_중': 2550,
  '택배비_대': 3000,
  '택배비_특대': 4900,
  '택배비_특대2': 5850,
  '택배비_이형': 3000,
  '포장작업비': 500,
  'WMS이용비': 30000,
  '보관비_월추정': 0,
  '입고비_월추정': 0,
  '스티커작업비_월추정': 0,
  '합포비_건당': 0,
}
```

- [ ] **Step 2: PricingEditor에 박스 사이즈별 단가 행 추가**

`components/SettingsPanel.js`에서 PricingEditor의 LABELS 배열을 확인하고, 박스 사이즈별 단가를 추가:

```js
const LABELS = {
  '택배비_소': { label: '택배비 소', unit: '원/건' },
  '택배비_중': { label: '택배비 중', unit: '원/건' },
  '택배비_대': { label: '택배비 대', unit: '원/건' },
  '택배비_특대': { label: '택배비 특대', unit: '원/건' },
  '택배비_특대2': { label: '택배비 특대2', unit: '원/건' },
  '택배비_이형': { label: '택배비 이형', unit: '원/건' },
  '포장작업비': { label: '포장작업비 (건당)', unit: '원/건' },
  'WMS이용비': { label: 'WMS 이용비 (월)', unit: '원/월' },
  '보관비_월추정': { label: '보관비 (월 추정)', unit: '원/월' },
  '입고비_월추정': { label: '입고비 (월 추정)', unit: '원/월' },
  '스티커작업비_월추정': { label: '스티커작업비 (월 추정)', unit: '원/월' },
  '합포비_건당': { label: '합포비 (건당)', unit: '원/건' },
}
```

- [ ] **Step 3: 기존 테스트 확인**

Run: `npx jest --verbose`
Expected: ALL PASS (storage 테스트가 있다면)

- [ ] **Step 4: 커밋**

```bash
git add lib/storage.js components/SettingsPanel.js
git commit -m "feat: add per-box-size delivery pricing"
```

---

### Task 4: Calculator 박스 비율 학습 + 정확한 예측

**Files:**
- Modify: `lib/calculator.js`
- Modify: `__tests__/calculator.test.js`

- [ ] **Step 1: calcBoxRatios 테스트 작성**

`__tests__/calculator.test.js`에 추가:

```js
import { calcBoxRatios } from '@/lib/calculator'

describe('calcBoxRatios', () => {
  test('computes average ratios from settlements with boxBreakdown', () => {
    const settlements = {
      '2026-03': { '택배비': 28500, boxBreakdown: { '소': 10, '대': 2 } },
      '2026-04': { '택배비': 45000, boxBreakdown: { '소': 18, '중': 2 } },
    }
    const ratios = calcBoxRatios(settlements)
    // 3월: 소 83.3%, 대 16.7%
    // 4월: 소 90%, 중 10%
    // 평균: 소 86.7%, 대 8.3%, 중 5%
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
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx jest __tests__/calculator.test.js --verbose`
Expected: FAIL — `calcBoxRatios` is not exported

- [ ] **Step 3: calcBoxRatios 구현**

`lib/calculator.js`에 추가:

```js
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
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx jest __tests__/calculator.test.js --verbose`
Expected: PASS

- [ ] **Step 5: calcMonthCost 박스 비율 적용 테스트 작성**

```js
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
```

- [ ] **Step 6: calcMonthCost 수정**

`lib/calculator.js`의 `calcMonthCost` 시그니처와 택배비 계산 로직 수정:

```js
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

  const wms = pricing['WMS이용비'] || 30000
  const packagingCost = orderCount * (pricing['포장작업비'] || 0)

  const result = {
    '택배비': deliveryCost,
    // ... 나머지 기존 로직 동일
```

- [ ] **Step 7: 기존 테스트 포함 전체 통과 확인**

Run: `npx jest __tests__/calculator.test.js --verbose`
Expected: ALL PASS

- [ ] **Step 8: predictNextMonth도 boxRatios 사용하도록 수정**

`predictNextMonth` 함수에서 `calcBoxRatios`를 호출하고 `calcMonthCost`에 전달:

```js
export function predictNextMonth({ monthlyOrders, settlements, pricing }) {
  // ... 기존 avgOrders, avgSettlement 로직 동일 ...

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
```

- [ ] **Step 9: 전체 테스트 통과 확인**

Run: `npx jest --verbose`
Expected: ALL PASS

- [ ] **Step 10: 커밋**

```bash
git add lib/calculator.js __tests__/calculator.test.js
git commit -m "feat: box-ratio-based delivery cost prediction"
```

---

### Task 5: page.js에 boxRatios 연결

**Files:**
- Modify: `app/page.js:82-195` (computed useMemo)

- [ ] **Step 1: computed에서 boxRatios 계산 후 calcMonthCost에 전달**

`app/page.js`의 `computed` useMemo 내부 수정:

```js
const computed = useMemo(() => {
  const { pricing, settlements, apiOrders, extraOrders } = state

  // 박스 비율 학습
  const boxRatios = calcBoxRatios(settlements)

  // ... allMonthKeys, months, monthlyOrders 동일 ...

  // 월별 비용 데이터 — boxRatios 전달
  const monthlyData = {}
  for (const m of months) {
    monthlyData[m] = calcMonthCost({
      orderCount: monthlyOrders[m] || 0,
      pricing,
      settlement: settlements[m] || {},
      boxRatios,
    })
  }

  // ... 나머지 동일 ...

  return {
    // 기존 필드 + boxRatios 추가
    boxRatios,
    months,
    monthlyData,
    // ...
  }
}, [state])
```

import에 `calcBoxRatios` 추가:

```js
import { calcMonthCost, predictNextMonth, calcRevenueRatio, calcBoxRatios } from '@/lib/calculator'
```

- [ ] **Step 2: 로컬에서 앱 동작 확인**

Run: `npx next dev`
기존 화면이 정상적으로 로드되는지 확인 (boxBreakdown 없는 기존 데이터에서도 정상 동작해야 함)

- [ ] **Step 3: 커밋**

```bash
git add app/page.js
git commit -m "feat: connect boxRatios to monthly cost calculation"
```

---

## Phase 2: 당월 실시간 예측

### Task 6: 당월 예측 함수 추가

**Files:**
- Modify: `lib/calculator.js`
- Modify: `__tests__/calculator.test.js`

- [ ] **Step 1: predictCurrentMonth 테스트 작성**

```js
describe('predictCurrentMonth', () => {
  test('extrapolates current month orders', () => {
    const result = predictCurrentMonth({
      currentOrders: 50,
      elapsedDays: 10,
      totalDays: 31,
      pricing: { '택배비_소': 2250, 'WMS이용비': 30000 },
      boxRatios: null,
    })
    expect(result.projectedOrders).toBe(155) // Math.round(50/10*31)
    expect(result.progress).toBeCloseTo(32.3, 0) // 10/31*100
  })

  test('applies boxRatios to projected delivery cost', () => {
    const result = predictCurrentMonth({
      currentOrders: 50,
      elapsedDays: 10,
      totalDays: 31,
      pricing: { '택배비_소': 2250, '택배비_대': 3000, 'WMS이용비': 30000 },
      boxRatios: { '소': 0.8, '대': 0.2 },
    })
    // 155건 × (0.8×2250 + 0.2×3000) = 155 × 2400 = 372,000 근사
    expect(result['택배비']).toBeGreaterThan(0)
    expect(result.projectedOrders).toBe(155)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx jest __tests__/calculator.test.js --verbose`
Expected: FAIL

- [ ] **Step 3: predictCurrentMonth 구현**

```js
/**
 * 당월 실시간 예측
 */
export function predictCurrentMonth({ currentOrders, elapsedDays, totalDays, pricing, boxRatios, settlement = {} }) {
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
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx jest __tests__/calculator.test.js --verbose`
Expected: ALL PASS

- [ ] **Step 5: 커밋**

```bash
git add lib/calculator.js __tests__/calculator.test.js
git commit -m "feat: add current month prediction function"
```

---

### Task 7: HeroCard 당월 예측 표시

**Files:**
- Modify: `components/HeroCard.js`
- Modify: `app/page.js`

- [ ] **Step 1: HeroCard에 진행률 바와 부가 정보 추가**

`components/HeroCard.js` 수정 — props 확장:

```js
export default function HeroCard({ amount, monthLabel, progress, subText }) {
  return (
    <div className="bg-gradient-to-br from-gray-900 to-gray-800 text-white rounded-2xl p-8 text-center">
      <p className="text-gray-400 text-sm">{monthLabel}</p>
      <p className="text-4xl font-extrabold mt-2">
        {(amount || 0).toLocaleString()}원
      </p>
      {subText && (
        <p className="text-gray-400 text-sm mt-2">{subText}</p>
      )}
      {progress != null && (
        <div className="mt-4 mx-auto max-w-xs">
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>월 진행률</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 rounded-full transition-all"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: page.js에서 당월 예측 계산 후 HeroCard에 전달**

`app/page.js`의 `computed` useMemo에 당월 예측 추가:

```js
import { calcMonthCost, predictNextMonth, calcRevenueRatio, calcBoxRatios, predictCurrentMonth } from '@/lib/calculator'

// computed 내부에 추가:
const now = new Date()
const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
const elapsedDays = now.getDate()
const totalDaysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
const currentMonthOrders = monthlyOrders[currentMonthKey] || 0

const currentMonthPrediction = predictCurrentMonth({
  currentOrders: currentMonthOrders,
  elapsedDays,
  totalDays: totalDaysInMonth,
  pricing,
  boxRatios,
  settlement: settlements[currentMonthKey] || {},
})

// return에 추가
return {
  // ... 기존 필드 ...
  currentMonthPrediction,
  currentMonthKey,
}
```

HeroCard 렌더링 수정 — 당월 예측을 메인으로, 다음달 예측을 서브로:

```jsx
<HeroCard
  amount={computed.currentMonthPrediction['합계']}
  monthLabel={`${computed.currentMonthKey} 예상 물류비`}
  progress={computed.currentMonthPrediction.progress}
  subText={`현재 ${computed.currentMonthPrediction.currentOrders}건 → 월말 예상 ${computed.currentMonthPrediction.projectedOrders}건`}
/>
```

- [ ] **Step 3: 로컬 확인**

Run: `npx next dev`
HeroCard에 이번 달 예상 물류비 + 진행률 바 + 건수가 표시되는지 확인

- [ ] **Step 4: 커밋**

```bash
git add components/HeroCard.js app/page.js
git commit -m "feat: show current month prediction with progress bar"
```

---

## Phase 3: What-if 시뮬레이터

### Task 8: Simulator 컴포넌트

**Files:**
- Create: `components/Simulator.js`
- Modify: `app/page.js`

- [ ] **Step 1: Simulator 컴포넌트 작성**

`components/Simulator.js`:

```jsx
'use client'
import { useState, useMemo } from 'react'
import { calcMonthCost } from '@/lib/calculator'

const BOX_SIZES = ['소', '중', '대', '특대', '특대2', '이형']

export default function Simulator({ pricing, boxRatios, baseOrders }) {
  const [orderCount, setOrderCount] = useState(baseOrders || 100)

  const result = useMemo(() => {
    return calcMonthCost({
      orderCount,
      pricing,
      settlement: {},
      boxRatios,
    })
  }, [orderCount, pricing, boxRatios])

  // 박스별 예상 건수
  const boxCounts = useMemo(() => {
    if (!boxRatios) return null
    const counts = {}
    for (const [size, ratio] of Object.entries(boxRatios)) {
      counts[size] = Math.round(orderCount * ratio)
    }
    return counts
  }, [orderCount, boxRatios])

  return (
    <div className="bg-white rounded-xl border p-6 space-y-6">
      <h2 className="text-lg font-bold text-gray-900">What-if 시뮬레이터</h2>
      <p className="text-sm text-gray-500">주문 수를 조절하여 예상 물류비를 확인하세요.</p>

      {/* 주문수 슬라이더 */}
      <div>
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-gray-700">월 주문 수</span>
          <span className="text-2xl font-bold text-blue-600">{orderCount}건</span>
        </div>
        <input
          type="range"
          min="0"
          max="1000"
          value={orderCount}
          onChange={(e) => setOrderCount(parseInt(e.target.value))}
          className="w-full accent-blue-600"
        />
        <div className="flex justify-between text-xs text-gray-400">
          <span>0</span>
          <span>500</span>
          <span>1,000</span>
        </div>
      </div>

      {/* 예상 비용 */}
      <div className="bg-gray-50 rounded-lg p-4 text-center">
        <p className="text-sm text-gray-500">예상 물류비 (VAT 포함)</p>
        <p className="text-3xl font-extrabold text-gray-900 mt-1">
          {(result['합계'] || 0).toLocaleString()}원
        </p>
        <p className="text-sm text-gray-400 mt-1">
          건당 {orderCount > 0 ? Math.round(result['합계'] / orderCount).toLocaleString() : 0}원
        </p>
      </div>

      {/* 박스 분포 */}
      {boxCounts && (
        <div>
          <h3 className="text-sm font-medium text-gray-700 mb-3">박스 사이즈 예상 분포</h3>
          {BOX_SIZES.filter(s => boxCounts[s] > 0).map(size => {
            const count = boxCounts[size]
            const pct = orderCount > 0 ? (count / orderCount * 100).toFixed(0) : 0
            return (
              <div key={size} className="mb-2">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">{size} ({count}건)</span>
                  <span className="text-gray-400">{pct}%</span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* 비용 내역 */}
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

      {!boxRatios && (
        <p className="text-xs text-amber-600 bg-amber-50 rounded p-3">
          정산서를 업로드하면 박스 사이즈별 비율이 반영되어 더 정확한 예측이 가능합니다.
        </p>
      )}
    </div>
  )
}
```

- [ ] **Step 2: page.js에 Simulator 추가**

import 추가:
```js
import Simulator from '@/components/Simulator'
```

Dashboard의 JSX에서 CrossValidation 아래에 추가:

```jsx
<Simulator
  pricing={state.pricing}
  boxRatios={computed.boxRatios}
  baseOrders={computed.currentMonthPrediction?.projectedOrders || 100}
/>
```

- [ ] **Step 3: 로컬 확인**

Run: `npx next dev`
페이지 하단에 시뮬레이터가 표시되고, 슬라이더 조절 시 비용이 실시간 변경되는지 확인

- [ ] **Step 4: 커밋**

```bash
git add components/Simulator.js app/page.js
git commit -m "feat: add what-if logistics cost simulator"
```

---

## Phase 4: 정리 및 배포

### Task 9: 전체 테스트 및 배포

**Files:** 없음 (검증만)

- [ ] **Step 1: 전체 테스트 실행**

Run: `npx jest --verbose`
Expected: ALL PASS

- [ ] **Step 2: 빌드 확인**

Run: `npx next build`
Expected: 빌드 성공

- [ ] **Step 3: Vercel 배포**

상위 폴더(rossehan-projects)에서:
```bash
cd C:/Users/admin/Desktop/rossehan-projects
npx vercel --prod
```

- [ ] **Step 4: 배포 후 확인**

https://odd-calc-five.vercel.app/ 에서:
1. HeroCard에 당월 예측 + 진행률 바 표시되는지
2. 시뮬레이터 슬라이더 동작 확인
3. 정산서 재업로드 시 boxBreakdown 반영되는지

- [ ] **Step 5: 커밋 (필요시)**

```bash
git add -A
git commit -m "chore: finalize box-mix prediction and simulator"
```
