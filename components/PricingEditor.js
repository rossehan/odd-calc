'use client'
import { useState } from 'react'
import { useApp } from '@/context/AppContext'

const LABELS = {
  '택배비_소': { label: '택배비 소', unit: '원/건' },
  '택배비_중': { label: '택배비 중', unit: '원/건' },
  '택배비_대': { label: '택배비 대', unit: '원/건' },
  '택배비_특대': { label: '택배비 특대', unit: '원/건' },
  '택배비_특대2': { label: '택배비 특대2', unit: '원/건' },
  '택배비_이형': { label: '택배비 이형', unit: '원/건' },
  '포장작업비': { label: '포장작업비 (건당)', unit: '원/건' },
  'WMS이용비': { label: 'WMS 이용비 (월)', unit: '원/월' },
  '보관비_월추정': { label: '보관비 (월 추정)', unit: '원/월', hint: '정산서 없을 때 사용' },
  '입고비_월추정': { label: '입고비 (월 추정)', unit: '원/월', hint: '정산서 없을 때 사용' },
  '스티커작업비_월추정': { label: '스티커작업비 (월 추정)', unit: '원/월', hint: '정산서 없을 때 사용' },
  '합포비_건당': { label: '합포비 (건당)', unit: '원/건', hint: '주문수 × 단가로 계산' },
}

export default function PricingEditor() {
  const { state, dispatch } = useApp()
  const [editing, setEditing] = useState({ ...state.pricing })

  const handleSave = () => {
    const parsed = {}
    for (const [k, v] of Object.entries(editing)) {
      parsed[k] = parseInt(String(v).replace(/,/g, '')) || 0
    }
    dispatch({ type: 'SET_PRICING', payload: parsed })
  }

  const keys = Object.keys(LABELS)
  // 편집 상태에 없는 키도 포함
  for (const k of keys) {
    if (!(k in editing)) editing[k] = state.pricing[k] || 0
  }

  return (
    <div className="space-y-3">
      <h3 className="font-medium text-sm text-gray-700">단가 설정</h3>
      <div className="space-y-2">
        {keys.map((key) => {
          const info = LABELS[key]
          return (
            <div key={key}>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-600 w-36">{info.label}</label>
                <input
                  type="text"
                  value={editing[key] || ''}
                  onChange={(e) => setEditing({ ...editing, [key]: e.target.value })}
                  className="border rounded px-2 py-1 text-sm w-24 text-right"
                  placeholder="0"
                />
                <span className="text-xs text-gray-400">{info.unit}</span>
              </div>
              {info.hint && (
                <p className="text-[10px] text-gray-400 ml-36 pl-2">{info.hint}</p>
              )}
            </div>
          )
        })}
      </div>
      <button onClick={handleSave} className="bg-blue-600 text-white px-3 py-1.5 rounded text-xs font-medium">
        저장
      </button>
    </div>
  )
}
