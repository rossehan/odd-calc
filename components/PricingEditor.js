'use client'
import { useState } from 'react'
import { useApp } from '@/context/AppContext'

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

  return (
    <div className="space-y-2">
      <h3 className="font-medium text-sm text-gray-700">단가 편집</h3>
      {Object.entries(editing).map(([key, val]) => (
        <div key={key} className="flex items-center gap-2">
          <label className="text-xs text-gray-500 w-24">{key}</label>
          <input
            type="text"
            value={val}
            onChange={(e) => setEditing({ ...editing, [key]: e.target.value })}
            className="border rounded px-2 py-1 text-sm w-24 text-right"
          />
          <span className="text-xs text-gray-400">원</span>
        </div>
      ))}
      <button onClick={handleSave} className="bg-blue-600 text-white px-3 py-1 rounded text-xs">저장</button>
    </div>
  )
}
