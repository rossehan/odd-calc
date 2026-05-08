'use client'
import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import ManualSettlement from './ManualSettlement'

export default function SettlementSection({ months }) {
  const { state, dispatch } = useApp()
  const [parsedSettlements, setParsedSettlements] = useState([])
  const [parseError, setParseError] = useState(false)
  const [showUpload, setShowUpload] = useState(false)
  const [manualMonth, setManualMonth] = useState('')
  const [uploading, setUploading] = useState(false)

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files)
    if (!files.length) return

    setUploading(true)
    setParseError(false)
    setParsedSettlements([])

    try {
      const formData = new FormData()
      for (const file of files) {
        formData.append('files', file)
      }

      const res = await fetch('/api/parse-settlement', { method: 'POST', body: formData })
      const data = await res.json()

      if (data.success && data.results) {
        const ok = data.results.filter(r => !r.error)
        const failed = data.results.filter(r => r.error)
        if (ok.length > 0) setParsedSettlements(ok)
        if (failed.length > 0) setParseError(true)
      } else {
        setParseError(true)
      }
    } catch {
      setParseError(true)
    }
    setUploading(false)
  }

  const confirmSettlements = () => {
    for (const s of parsedSettlements) {
      const now = new Date()
      const year = s.month > now.getMonth() + 1 ? now.getFullYear() - 1 : now.getFullYear()
      const monthKey = `${year}-${String(s.month).padStart(2, '0')}`
      const payload = { ...s.items }
      if (s.total) {
        // 부가세가 있으면 소계 = 합계 - 부가세, 없으면 소계 = 합계
        const tax = s.items['부가세'] || 0
        payload['소계'] = s.total - tax
        payload['합계'] = s.total
      }
      if (s.boxBreakdown) {
        payload.boxBreakdown = s.boxBreakdown
      }
      dispatch({ type: 'SET_SETTLEMENT', month: monthKey, payload })
    }
    setParsedSettlements([])
    setShowUpload(false)
  }

  const handleManualSave = (month, data) => {
    dispatch({ type: 'SET_SETTLEMENT', month, payload: data })
    setParseError(false)
    setManualMonth('')
    setShowUpload(false)
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-gray-900">정산서 현황</h2>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          {showUpload ? '닫기' : '정산서 추가'}
        </button>
      </div>

      {/* 월별 정산서 상태 */}
      <div className="flex flex-wrap gap-2">
        {months.map(m => {
          const hasSettlement = !!state.settlements[m]
          return (
            <div
              key={m}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                hasSettlement
                  ? 'bg-green-100 text-green-700 border border-green-200'
                  : 'bg-gray-100 text-gray-500 border border-gray-200'
              }`}
            >
              {m} {hasSettlement ? '(정산서)' : '(추정값)'}
            </div>
          )
        })}
      </div>

      {/* 업로드 영역 */}
      {showUpload && (
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm text-gray-600">정산서 PDF를 업로드하면 실제 비용이 반영됩니다.</p>

          <label className="block border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors cursor-pointer">
            <input
              type="file"
              accept=".pdf"
              multiple
              onChange={handleFiles}
              className="hidden"
            />
            <p className="text-gray-500 text-lg">정산서 PDF (여러 개 가능)</p>
            <p className="text-gray-400 text-sm mt-1">클릭하여 선택</p>
          </label>

          {uploading && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-blue-700 text-sm">
              파싱 중...
            </div>
          )}

          {parsedSettlements.length > 0 && (
            <div className="bg-green-50 p-4 rounded-lg space-y-2">
              <p className="font-medium text-green-800 text-sm">파싱 결과:</p>
              {parsedSettlements.map((s, i) => (
                <div key={i} className="text-sm text-green-700">
                  <p className="font-medium">{s.filename} → {s.month}월</p>
                  {Object.entries(s.items).map(([k, v]) => (
                    <p key={k} className="text-xs ml-4">{k}: {v?.toLocaleString()}원</p>
                  ))}
                  {s.total > 0 && <p className="text-xs ml-4 font-medium">총계: {s.total?.toLocaleString()}원</p>}
                </div>
              ))}
              <button onClick={confirmSettlements} className="bg-green-600 text-white px-4 py-2 rounded text-sm font-medium">
                저장
              </button>
            </div>
          )}

          {parseError && (
            <div className="space-y-2">
              <p className="text-sm text-red-600">PDF 파싱 실패 — 직접 입력할 수 있습니다:</p>
              <div className="flex items-center gap-2">
                <input
                  type="month"
                  value={manualMonth}
                  onChange={e => setManualMonth(e.target.value)}
                  className="border rounded px-2 py-1 text-sm"
                />
              </div>
              {manualMonth && <ManualSettlement month={manualMonth} onSave={handleManualSave} />}
            </div>
          )}

          {!parseError && !parsedSettlements.length && !uploading && (
            <button
              onClick={() => setManualMonth(months[months.length - 1] || '')}
              className="text-blue-600 text-sm underline"
            >
              PDF 없이 직접 입력
            </button>
          )}

          {manualMonth && !parseError && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600">월:</label>
                <input
                  type="month"
                  value={manualMonth}
                  onChange={e => setManualMonth(e.target.value)}
                  className="border rounded px-2 py-1 text-sm"
                />
              </div>
              <ManualSettlement month={manualMonth} onSave={handleManualSave} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
