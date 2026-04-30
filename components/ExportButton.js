'use client'
import { exportToXlsx } from '@/lib/exportXlsx'

export default function ExportButton({ months, monthlyData, crossValidation }) {
  return (
    <button
      onClick={() => exportToXlsx({ months, monthlyData, crossValidation })}
      className="bg-green-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-green-700"
    >
      엑셀 다운로드
    </button>
  )
}
