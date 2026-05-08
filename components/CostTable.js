'use client'

const COST_ITEMS = ['택배비', '포장작업비', '보관비', '입고비', '스티커작업비', '합포비', 'WMS이용비', '소계', '부가세', '합계']

export default function CostTable({ monthlyData, months }) {
  if (!months || months.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-400">
        데이터가 없습니다. 정산서를 업로드하거나 API를 연결해주세요.
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
      <table className="w-full text-sm min-w-[500px]">
        <thead>
          <tr className="border-b bg-gray-50">
            <th className="text-left p-3 font-medium text-gray-600 sticky left-0 bg-gray-50 z-10">항목</th>
            {months.map(m => (
              <th key={m} className="text-right p-3 font-medium text-gray-600 whitespace-nowrap">{m}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COST_ITEMS.map(item => (
            <tr key={item} className={`border-b ${item === '합계' ? 'font-bold bg-blue-50' : ''}`}>
              <td className={`p-3 text-gray-700 sticky left-0 z-10 ${item === '합계' ? 'bg-blue-50' : 'bg-white'}`}>{item}</td>
              {months.map(m => (
                <td key={m} className="p-3 text-right text-gray-900">
                  {monthlyData[m]?.[item] != null
                    ? monthlyData[m][item].toLocaleString()
                    : '-'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
