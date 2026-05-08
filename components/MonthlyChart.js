'use client'
import { ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

const formatWon = (v) => `${(v / 10000).toFixed(0)}만`

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border rounded-lg shadow-lg p-3 text-sm">
      <p className="font-medium text-gray-900 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>
          {p.name}: {p.name === '주문수' ? `${p.value}건` : `${p.value.toLocaleString()}원`}
        </p>
      ))}
    </div>
  )
}

export default function MonthlyChart({ months, monthlyData, monthlyOrders }) {
  if (!months || months.length === 0) return null

  const data = months.map(m => ({
    month: m.slice(2).replace('-', '/'),
    cost: monthlyData[m]?.['합계'] || 0,
    orders: monthlyOrders[m] || 0,
  }))

  return (
    <div className="bg-white rounded-xl shadow-sm border p-5">
      <h2 className="font-bold text-gray-900 mb-4">월별 추이</h2>
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#6b7280' }} />
          <YAxis
            yAxisId="cost"
            tick={{ fontSize: 12, fill: '#6b7280' }}
            tickFormatter={formatWon}
            width={50}
          />
          <YAxis
            yAxisId="orders"
            orientation="right"
            tick={{ fontSize: 12, fill: '#6b7280' }}
            tickFormatter={v => `${v}건`}
            width={45}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: 12 }}
            formatter={(value) => <span className="text-gray-600">{value}</span>}
          />
          <Bar
            yAxisId="orders"
            dataKey="orders"
            name="주문수"
            fill="#e0e7ff"
            radius={[4, 4, 0, 0]}
            barSize={30}
          />
          <Line
            yAxisId="cost"
            type="monotone"
            dataKey="cost"
            name="물류비"
            stroke="#2563eb"
            strokeWidth={2.5}
            dot={{ r: 4, fill: '#2563eb', strokeWidth: 2, stroke: '#fff' }}
            activeDot={{ r: 6 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
