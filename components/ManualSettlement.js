'use client'
import { useState } from 'react'

const ITEMS = ['택배비', '보관비', '입고비', '검수비', '반출비', '스티커작업비', '합포비', 'WMS이용비', '부가세']

export default function ManualSettlement({ month, onSave }) {
  const [values, setValues] = useState(
    Object.fromEntries(ITEMS.map(k => [k, '']))
  )

  const handleSave = () => {
    const parsed = {}
    for (const [k, v] of Object.entries(values)) {
      const num = parseInt(v.replace(/,/g, ''))
      if (!isNaN(num) && num > 0) parsed[k] = num
    }
    onSave(month, parsed)
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">PDF 파싱 실패 - 수동으로 입력해주세요</p>
      {ITEMS.map(item => (
        <div key={item} className="flex items-center gap-3">
          <label className="w-28 text-sm text-gray-700">{item}</label>
          <input
            type="text"
            value={values[item]}
            onChange={(e) => setValues({ ...values, [item]: e.target.value })}
            placeholder="0"
            className="border rounded px-3 py-1.5 text-sm w-32"
          />
          <span className="text-xs text-gray-400">원</span>
        </div>
      ))}
      <button onClick={handleSave} className="bg-blue-600 text-white px-4 py-2 rounded text-sm mt-2">
        저장
      </button>
    </div>
  )
}
