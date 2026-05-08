'use client'
import { crossValidate } from '@/lib/calculator'

export default function CrossValidation({ monthlyPredicted, monthlyActual, months, correctionFactors }) {
  const hasData = months.some(m => monthlyPredicted[m] || monthlyActual[m])
  if (!hasData) return null

  return (
    <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
      <h3 className="p-3 font-bold text-gray-900 border-b">교차검증 (예측 vs 실제)</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-gray-50">
            <th className="text-left p-3">월</th>
            <th className="text-right p-3">예측 택배비</th>
            <th className="text-right p-3">실제 택배비</th>
            <th className="text-right p-3">오차</th>
          </tr>
        </thead>
        <tbody>
          {months.map(m => {
            const predicted = monthlyPredicted[m] || 0
            const actual = monthlyActual[m] || 0
            if (!predicted && !actual) return null
            const result = crossValidate(predicted, actual)
            return (
              <tr key={m} className="border-b">
                <td className="p-3">{m}</td>
                <td className="p-3 text-right">{predicted.toLocaleString()}</td>
                <td className="p-3 text-right">{actual.toLocaleString()}</td>
                <td className={`p-3 text-right font-medium ${result.isHighError ? 'text-red-600' : 'text-gray-600'}`}>
                  {result.diff > 0 ? '+' : ''}{result.diff.toLocaleString()} ({result.errorRate}%)
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {correctionFactors && Object.keys(correctionFactors).length > 0 && (
        <div className="p-3 border-t">
          <h4 className="text-sm font-medium text-gray-700 mb-2">보정 계수</h4>
          <div className="space-y-1">
            {Object.entries(correctionFactors).map(([key, data]) => (
              <div key={key} className="flex justify-between text-sm">
                <span className="text-gray-600">{key}</span>
                <span className="font-medium">{data.factor > 1 ? '+' : ''}{((data.factor - 1) * 100).toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {correctionFactors && Object.values(correctionFactors).some(f => f.history?.length > 0) && (
        <div className="p-3 border-t">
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
    </div>
  )
}
