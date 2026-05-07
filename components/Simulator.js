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
