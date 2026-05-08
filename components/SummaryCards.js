'use client'

function Card({ label, value, sub }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border p-5">
      <p className="text-gray-500 text-xs">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
      {sub && <p className="text-sm text-gray-400 mt-1">{sub}</p>}
    </div>
  )
}

export default function SummaryCards({ prevChange, revenueRatio, topCost, hasApi }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Card
        label="전월 대비"
        value={prevChange != null ? `${prevChange > 0 ? '+' : ''}${prevChange.toFixed(1)}%` : '-'}
      />
      <Card
        label="매출 대비 물류비"
        value={revenueRatio != null ? `${revenueRatio.toFixed(1)}%` : '-'}
        sub={!hasApi ? 'API 연결 필요' : undefined}
      />
      <Card
        label="최대 비용 항목"
        value={topCost?.name || '-'}
        sub={topCost?.ratio ? `전체의 ${topCost.ratio.toFixed(0)}%` : ''}
      />
    </div>
  )
}
