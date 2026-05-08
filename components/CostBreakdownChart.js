'use client'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'

const COLORS = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#dc2626', '#0891b2', '#4f46e5']
const COST_KEYS = ['택배비', '포장작업비', '보관비', '입고비', '스티커작업비', '합포비', 'WMS이용비']

export default function CostBreakdownChart({ monthlyData, months }) {
  const latestMonth = [...months].reverse().find(m => monthlyData[m]?.['합계'] > 0)
  if (!latestMonth) return null

  const data = monthlyData[latestMonth]
  const total = data['합계'] || 1
  const items = COST_KEYS
    .filter(k => data[k] > 0)
    .map(k => ({ name: k, value: data[k] }))

  if (items.length === 0) return null

  return (
    <div className="bg-white rounded-xl shadow-sm border p-5">
      <h2 className="font-bold text-gray-900 mb-1">비용 구성</h2>
      <p className="text-xs text-gray-400 mb-3">{latestMonth} 기준</p>
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="w-full sm:w-1/2">
          <ResponsiveContainer width="100%" height={200} minWidth={100}>
            <PieChart>
              <Pie
                data={items}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                dataKey="value"
                strokeWidth={2}
                stroke="#fff"
              >
                {items.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={v => `${v.toLocaleString()}원`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-2 w-full sm:w-1/2">
          {items.map((item, i) => {
            const pct = ((item.value / total) * 100).toFixed(0)
            return (
              <div key={item.name} className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: COLORS[i % COLORS.length] }}
                />
                <span className="text-sm text-gray-600 min-w-[80px]">{item.name}</span>
                <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: COLORS[i % COLORS.length],
                    }}
                  />
                </div>
                <span className="text-xs text-gray-500 min-w-[32px] text-right">{pct}%</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
