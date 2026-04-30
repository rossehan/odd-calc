'use client'
import { crossValidate } from '@/lib/calculator'

export default function CrossValidation({ monthlyPredicted, monthlyActual, months }) {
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
    </div>
  )
}
