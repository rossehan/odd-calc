'use client'
import { useMemo, useState, useEffect, useCallback, useRef } from 'react'
import { AppProvider, useApp } from '@/context/AppContext'
import Onboarding from '@/components/Onboarding'
import HeroCard from '@/components/HeroCard'
import SummaryCards from '@/components/SummaryCards'
import CostTable from '@/components/CostTable'
import CrossValidation from '@/components/CrossValidation'
import SettlementSection from '@/components/SettlementSection'
import SettingsPanel from '@/components/SettingsPanel'
import ExportButton from '@/components/ExportButton'
import PdfViewerModal from '@/components/PdfViewerModal'
import Simulator from '@/components/Simulator'
import MonthlyChart from '@/components/MonthlyChart'
import CostBreakdownChart from '@/components/CostBreakdownChart'
import ErrorBoundary from '@/components/ErrorBoundary'
import { calcMonthCost, calcMonthCostV2, predictNextMonth, calcRevenueRatio, calcBoxRatios, predictCurrentMonth } from '@/lib/calculator'
import { projectMonthEnd, calcConfidenceInterval } from '@/lib/prediction'
import DailyOrderChart from '@/components/DailyOrderChart'

// 시작 월: 2025년 11월
const START_YEAR = 2025
const START_MONTH = 11

function getMonthRange() {
  const now = new Date()
  const months = []
  let y = START_YEAR, m = START_MONTH
  while (y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth() + 1)) {
    months.push({ year: y, month: m })
    m++
    if (m > 12) { m = 1; y++ }
  }
  return months
}

async function fetchMonth(year, month) {
  const [nRes, cRes] = await Promise.allSettled([
    fetch(`/api/naver-orders?year=${year}&month=${month}`).then(r => r.json()),
    fetch(`/api/coupang-orders?year=${year}&month=${month}`).then(r => r.json()),
  ])
  let totalOrders = 0, totalRevenue = 0
  const detail = {}
  if (nRes.status === 'fulfilled' && nRes.value?.success) {
    detail.naver = { orders: nRes.value.orderCount, revenue: nRes.value.revenue }
    totalOrders += nRes.value.orderCount
    totalRevenue += nRes.value.revenue
  }
  if (cRes.status === 'fulfilled' && cRes.value?.success) {
    detail.coupang = { orders: cRes.value.orderCount, revenue: cRes.value.revenue }
    totalOrders += cRes.value.orderCount
    totalRevenue += cRes.value.revenue
  }
  // Merge dailySummary from both sources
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

function Dashboard() {
  const { state, dispatch } = useApp()
  const [showQuote, setShowQuote] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [fetchProgress, setFetchProgress] = useState('')
  const fetchingRef = useRef(false)

  const hasApiData = Object.values(state.apiOrders).some(v => v?.orders > 0)

  const fetchAllMonths = useCallback(async () => {
    if (fetchingRef.current) return
    fetchingRef.current = true
    setFetching(true)
    const months = getMonthRange()
    for (let i = 0; i < months.length; i++) {
      const { year, month } = months[i]
      const key = `${year}-${String(month).padStart(2, '0')}`
      setFetchProgress(`${key} 조회 중... (${i + 1}/${months.length})`)
      try {
        const data = await fetchMonth(year, month)
        dispatch({ type: 'SET_API_ORDERS', month: key, payload: data })
        if (data.dailySummary && Object.keys(data.dailySummary).length > 0) {
          dispatch({ type: 'SET_DAILY_ORDERS', month: key, payload: data.dailySummary })
        }
      } catch { /* skip */ }
      if (i < months.length - 1) await new Promise(r => setTimeout(r, 300))
    }
    setFetching(false)
    setFetchProgress('')
    fetchingRef.current = false
  }, [dispatch])

  // 온보딩 완료 후 데이터 없으면 자동 조회
  useEffect(() => {
    if (state.onboarded && !hasApiData && !fetchingRef.current) {
      fetchAllMonths()
    }
  }, [state.onboarded]) // eslint-disable-line

  const computed = useMemo(() => {
    const { pricing, settlements, apiOrders, extraOrders } = state

    // 박스 비율 학습
    const boxRatios = calcBoxRatios(settlements)

    // 모든 월 키 수집 (settlements + apiOrders + extraOrders)
    const allMonthKeys = new Set([
      ...Object.keys(settlements),
      ...Object.keys(apiOrders),
      ...Object.keys(extraOrders),
    ])
    const months = [...allMonthKeys].sort()

    // 월별 주문 건수
    const monthlyOrders = {}
    for (const m of months) {
      const apiCount = apiOrders[m]?.orders || 0
      const extraCount = typeof extraOrders[m] === 'number' ? extraOrders[m] : 0
      monthlyOrders[m] = apiCount + extraCount
    }

    // 월별 비용 데이터
    const monthlyData = {}
    for (const m of months) {
      monthlyData[m] = calcMonthCost({
        orderCount: monthlyOrders[m] || 0,
        pricing,
        settlement: settlements[m] || {},
        boxRatios,
      })
    }

    // 현재 진행 중인 월 (아직 완료 안 됨) 제외한 완료된 월 목록
    const now = new Date()
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const completedMonths = months.filter(m => m < currentMonthKey)

    // 당월 실시간 예측 (V2: dailyOrders 기반 가중평균)
    const elapsedDays = now.getDate()
    const totalDaysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    const currentMonthDaily = state.dailyOrders[currentMonthKey] || {}
    const hasDailyData = Object.keys(currentMonthDaily).length > 0

    let currentMonthPrediction
    if (hasDailyData) {
      const projection = projectMonthEnd({
        dailySummary: currentMonthDaily,
        elapsedDays,
        totalDays: totalDaysInMonth,
      })
      const cost = calcMonthCostV2({
        orderCount: projection.projectedOrders,
        pricing,
        settlement: settlements[currentMonthKey] || {},
        boxDist: projection.boxDist,
        comboCount: projection.comboCount,
        correctionFactors: state.correctionFactors,
      })
      currentMonthPrediction = { ...projection, ...cost }
    } else {
      const currentMonthOrders = monthlyOrders[currentMonthKey] || 0
      currentMonthPrediction = predictCurrentMonth({
        currentOrders: currentMonthOrders,
        elapsedDays,
        totalDays: totalDaysInMonth,
        pricing,
        boxRatios,
        settlement: settlements[currentMonthKey] || {},
      })
    }

    // 신뢰구간
    const allHistories = Object.values(state.correctionFactors).flatMap(f => f.history || [])
    const confidence = calcConfidenceInterval(currentMonthPrediction['합계'] || 0, allHistories)

    // 다음달 예측 (완료된 월 기준)
    const completedOrders = {}
    for (const m of completedMonths) completedOrders[m] = monthlyOrders[m]
    const prediction = predictNextMonth({ monthlyOrders: completedOrders, settlements, pricing })

    // 다음달 라벨
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)
    const nextLabel = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`

    // 전월 대비 (완료된 월 기준)
    let prevChange = null
    if (completedMonths.length >= 2) {
      const last = monthlyData[completedMonths[completedMonths.length - 1]]?.['합계']
      const prev = monthlyData[completedMonths[completedMonths.length - 2]]?.['합계']
      if (last && prev && prev > 0) {
        prevChange = ((last - prev) / prev) * 100
      }
    }

    // 매출 대비 물류비 (완료된 월 중 매출 있는 가장 최근)
    let revenueRatio = null
    const hasApi = Object.values(apiOrders).some(v => v?.revenue > 0)
    if (completedMonths.length > 0 && hasApi) {
      const revenueMonth = [...completedMonths].reverse().find(m => apiOrders[m]?.revenue > 0)
      if (revenueMonth) {
        const cost = monthlyData[revenueMonth]?.['합계'] || 0
        const revenue = apiOrders[revenueMonth]?.revenue || 0
        revenueRatio = calcRevenueRatio(cost, revenue)
      }
    }

    // 최대 비용 항목 (완료된 월 중 가장 최근)
    let topCost = null
    if (completedMonths.length > 0) {
      const lastComplete = completedMonths[completedMonths.length - 1]
      const data = monthlyData[lastComplete]
      if (data) {
        const total = data['합계'] || 1
        const costKeys = ['택배비', '포장작업비', '보관비', '입고비', '스티커작업비', '합포비', 'WMS이용비']
        let maxKey = null
        let maxVal = 0
        for (const k of costKeys) {
          if ((data[k] || 0) > maxVal) {
            maxVal = data[k]
            maxKey = k
          }
        }
        if (maxKey) {
          topCost = { name: maxKey, ratio: (maxVal / total) * 100 }
        }
      }
    }

    // 교차검증용 predicted/actual
    const monthlyPredicted = {}
    const monthlyActual = {}
    for (const m of months) {
      const predicted = calcMonthCost({
        orderCount: monthlyOrders[m] || 0,
        pricing,
        settlement: {},
      })
      monthlyPredicted[m] = predicted['택배비'] || 0
      monthlyActual[m] = settlements[m]?.['택배비'] || 0
    }

    return {
      months,
      monthlyData,
      monthlyOrders,
      prediction,
      nextLabel,
      prevChange,
      revenueRatio,
      topCost,
      hasApi,
      monthlyPredicted,
      monthlyActual,
      boxRatios,
      currentMonthPrediction,
      currentMonthKey,
      confidence,
    }
  }, [state])

  return (
    <main className="min-h-screen p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">ODD 물류비 계산기</h1>
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={fetchAllMonths}
            disabled={fetching}
            className="bg-green-600 text-white px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
          >
            {fetching ? '조회 중...' : '새로고침'}
          </button>
          <ExportButton
            months={computed.months}
            monthlyData={computed.monthlyData}
            crossValidation={{}}
          />
          <SettingsPanel onShowQuote={() => setShowQuote(true)} />
        </div>
      </div>

      {fetching && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-blue-700 text-sm animate-pulse">
          {fetchProgress}
        </div>
      )}

      <HeroCard
        amount={computed.currentMonthPrediction['합계']}
        monthLabel={`${computed.currentMonthKey} 예상 물류비`}
        progress={computed.currentMonthPrediction.progress}
        subText={`현재 ${computed.currentMonthPrediction.currentOrders}건 → 월말 예상 ${computed.currentMonthPrediction.projectedOrders}건`}
        confidence={computed.confidence}
      />

      <SummaryCards
        prevChange={computed.prevChange}
        revenueRatio={computed.revenueRatio}
        topCost={computed.topCost}
        hasApi={computed.hasApi}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MonthlyChart
          months={computed.months}
          monthlyData={computed.monthlyData}
          monthlyOrders={computed.monthlyOrders}
        />
        <CostBreakdownChart
          monthlyData={computed.monthlyData}
          months={computed.months}
        />
      </div>

      <DailyOrderChart
        dailySummary={state.dailyOrders[computed.currentMonthKey]}
        totalDays={new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()}
        monthLabel={computed.currentMonthKey}
      />

      <CostTable months={computed.months} monthlyData={computed.monthlyData} />

      <SettlementSection months={computed.months} />

      <CrossValidation
        monthlyPredicted={computed.monthlyPredicted}
        monthlyActual={computed.monthlyActual}
        months={computed.months}
        correctionFactors={state.correctionFactors}
      />

      <Simulator
        pricing={state.pricing}
        baseOrders={computed.currentMonthPrediction?.projectedOrders || 100}
      />

      <PdfViewerModal base64={showQuote ? state.quotePdf : null} onClose={() => setShowQuote(false)} />
    </main>
  )
}

export default function Home() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <DashboardOrOnboarding />
      </AppProvider>
    </ErrorBoundary>
  )
}

function DashboardOrOnboarding() {
  const { state } = useApp()

  if (state.loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-gray-400 text-sm">로딩 중...</p>
        </div>
      </main>
    )
  }

  if (!state.onboarded) {
    return (
      <main className="min-h-screen p-8">
        <Onboarding />
      </main>
    )
  }

  return <Dashboard />
}
