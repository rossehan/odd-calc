'use client'
import { useMemo, useState } from 'react'
import { AppProvider, useApp } from '@/context/AppContext'
import Onboarding from '@/components/Onboarding'
import HeroCard from '@/components/HeroCard'
import SummaryCards from '@/components/SummaryCards'
import CostTable from '@/components/CostTable'
import CrossValidation from '@/components/CrossValidation'
import SettingsPanel from '@/components/SettingsPanel'
import ExportButton from '@/components/ExportButton'
import PdfViewerModal from '@/components/PdfViewerModal'
import { calcMonthCost, predictNextMonth, calcRevenueRatio } from '@/lib/calculator'

function Dashboard() {
  const { state } = useApp()
  const [showQuote, setShowQuote] = useState(false)

  const computed = useMemo(() => {
    const { pricing, settlements, apiOrders, extraOrders } = state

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
      })
    }

    // 다음달 예측
    const prediction = predictNextMonth({ monthlyOrders, settlements, pricing })

    // 다음달 라벨
    const now = new Date()
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)
    const nextLabel = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`

    // 전월 대비
    let prevChange = null
    if (months.length >= 2) {
      const last = monthlyData[months[months.length - 1]]?.['합계']
      const prev = monthlyData[months[months.length - 2]]?.['합계']
      if (last && prev && prev > 0) {
        prevChange = ((last - prev) / prev) * 100
      }
    }

    // 매출 대비 물류비
    let revenueRatio = null
    const hasApi = Object.values(apiOrders).some(v => v?.revenue > 0)
    if (months.length > 0 && hasApi) {
      const lastMonth = months[months.length - 1]
      const cost = monthlyData[lastMonth]?.['합계'] || 0
      const revenue = apiOrders[lastMonth]?.revenue || 0
      revenueRatio = calcRevenueRatio(cost, revenue)
    }

    // 최대 비용 항목
    let topCost = null
    if (months.length > 0) {
      const lastMonth = months[months.length - 1]
      const data = monthlyData[lastMonth]
      if (data) {
        const total = data['합계'] || 1
        const costKeys = ['택배비', '보관비', '입고비', '스티커작업비', '합포비', 'WMS이용비']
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
    }
  }, [state])

  return (
    <main className="min-h-screen p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">ODD 물류비 계산기</h1>
        <div className="flex items-center gap-3">
          <ExportButton
            months={computed.months}
            monthlyData={computed.monthlyData}
            crossValidation={{}}
          />
          <SettingsPanel onShowQuote={() => setShowQuote(true)} />
        </div>
      </div>

      <HeroCard amount={computed.prediction['합계']} monthLabel={`${computed.nextLabel} 예측`} />

      <SummaryCards
        prevChange={computed.prevChange}
        revenueRatio={computed.revenueRatio}
        topCost={computed.topCost}
        hasApi={computed.hasApi}
      />

      <CostTable months={computed.months} monthlyData={computed.monthlyData} />

      <CrossValidation
        monthlyPredicted={computed.monthlyPredicted}
        monthlyActual={computed.monthlyActual}
        months={computed.months}
      />

      <PdfViewerModal base64={showQuote ? state.quotePdf : null} onClose={() => setShowQuote(false)} />
    </main>
  )
}

export default function Home() {
  return (
    <AppProvider>
      <DashboardOrOnboarding />
    </AppProvider>
  )
}

function DashboardOrOnboarding() {
  const { state } = useApp()

  if (state.loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-gray-400">로딩 중...</p>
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
