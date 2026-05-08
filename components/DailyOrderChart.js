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
