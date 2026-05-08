'use client'
import { useState, useMemo } from 'react'
import { calcMonthCostV2 } from '@/lib/calculator'

export default function Simulator({ pricing, baseOrders }) {
  const [qty5, setQty5] = useState(Math.round((baseOrders || 100) * 0.6))
  const [qty30, setQty30] = useState(Math.round((baseOrders || 100) * 0.4))

  const { result, totalOrders } = useMemo(() => {
    const totalOrders = qty5 + qty30
    const boxDist = { '소': totalOrders }
    const comboCount = 0

    const result = calcMonthCostV2({
      orderCount: totalOrders, pricing, boxDist, comboCount,
    })
    return { result, totalOrders }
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
