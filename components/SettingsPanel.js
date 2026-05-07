'use client'
import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import FileUpload from './FileUpload'
import ManualSettlement from './ManualSettlement'
import PricingEditor from './PricingEditor'
// PDF 파싱은 서버 API 사용
import { countXlsxRows, aggregateOrders } from '@/lib/parseXlsx'

export default function SettingsPanel({ onShowQuote }) {
  const { state, dispatch } = useApp()
  const [open, setOpen] = useState(false)
  const [apiLoading, setApiLoading] = useState(false)
  const [apiResult, setApiResult] = useState(null)
  const [queryYear, setQueryYear] = useState(new Date().getFullYear())
  const [queryMonth, setQueryMonth] = useState(new Date().getMonth() + 1)
  const [parsedSettlements, setParsedSettlements] = useState([])
  const [parseError, setParseError] = useState(false)
  const [xlsxResult, setXlsxResult] = useState(null)
  const [extraMonth, setExtraMonth] = useState(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`)
  const [extraCount, setExtraCount] = useState('')

  const fetchApiOrders = async () => {
    setApiLoading(true)
    setApiResult(null)
    try {
      const [nRes, cRes] = await Promise.allSettled([
        fetch(`/api/naver-orders?year=${queryYear}&month=${queryMonth}`).then(r => r.json()),
        fetch(`/api/coupang-orders?year=${queryYear}&month=${queryMonth}`).then(r => r.json()),
      ])
      const monthKey = `${queryYear}-${String(queryMonth).padStart(2, '0')}`
      let totalOrders = 0
      let totalRevenue = 0
      const detail = {}

      if (nRes.status === 'fulfilled' && nRes.value?.success) {
        detail.naver = { orders: nRes.value.orderCount, revenue: nRes.value.revenue }
        totalOrders += nRes.value.orderCount
        totalRevenue += nRes.value.revenue
      }
      if (cRes.status === 'fulfilled' && cRes.value?.success) {
        detail.coupang = { orders: cRes.value.orderCount, revenue: cRes.value.revenue }
        totalOrders += cRes.value.orderCount
        totalRevenue += cRes.value.revenue
      }

      dispatch({
        type: 'SET_API_ORDERS',
        month: monthKey,
        payload: { orders: totalOrders, revenue: totalRevenue, ...detail },
      })
      setApiResult({ success: true, monthKey, totalOrders, totalRevenue, detail })
    } catch {
      setApiResult({ success: false })
    }
    setApiLoading(false)
  }

  const handleSettlementPdfs = async (files) => {
    setParseError(false)
    try {
      const formData = new FormData()
      for (const file of files) formData.append('files', file)
      const res = await fetch('/api/parse-settlement', { method: 'POST', body: formData })
      const data = await res.json()
      if (data.success && data.results) {
        const ok = data.results.filter(r => !r.error)
        if (ok.length > 0) setParsedSettlements(ok)
        else setParseError(true)
      } else {
        setParseError(true)
      }
    } catch {
      setParseError(true)
    }
  }

  const confirmSettlements = () => {
    for (const s of parsedSettlements) {
      const year = new Date().getFullYear()
      const monthKey = `${year}-${String(s.month).padStart(2, '0')}`
      dispatch({ type: 'SET_SETTLEMENT', month: monthKey, payload: s.items })
    }
    setParsedSettlements([])
  }

  const handleManualSave = (month, data) => {
    dispatch({ type: 'SET_SETTLEMENT', month, payload: data })
    setParseError(false)
  }

  const handleXlsxFiles = async (files) => {
    try {
      const XLSX = await import('xlsx')
      const parsed = []
      for (const file of files) {
        const buffer = await file.arrayBuffer()
        const wb = XLSX.read(buffer, { type: 'array' })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 })
        const rowCount = data.slice(1).filter(row =>
          row.some(cell => cell !== null && cell !== undefined && cell !== '')
        ).length
        parsed.push({ filename: file.name, rowCount })
      }
      const monthly = aggregateOrders(parsed)
      for (const [monthKey, count] of Object.entries(monthly)) {
        dispatch({ type: 'SET_EXTRA_ORDERS', month: monthKey, payload: count })
      }
      setXlsxResult({ success: true, monthly })
    } catch {
      setXlsxResult({ success: false })
    }
  }

  const handleQuotePdf = async (files) => {
    if (files.length === 0) return
    const file = files[0]
    const reader = new FileReader()
    reader.onload = () => {
      const base64 = reader.result.split(',')[1]
      dispatch({ type: 'SET_QUOTE_PDF', payload: base64 })
    }
    reader.readAsDataURL(file)
  }

  const saveExtraCount = () => {
    const count = parseInt(extraCount) || 0
    if (count > 0 && extraMonth) {
      dispatch({ type: 'SET_EXTRA_ORDERS', month: extraMonth, payload: count })
      setExtraCount('')
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-200"
      >
        설정
      </button>
    )
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="font-bold text-lg text-gray-900">설정</h2>
        <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
      </div>

      {/* API 주문 조회 */}
      <section className="space-y-3">
        <h3 className="font-medium text-sm text-gray-700">API 주문 조회</h3>
        <div className="flex items-center gap-2">
          <select value={queryYear} onChange={e => setQueryYear(Number(e.target.value))} className="border rounded px-2 py-1 text-sm">
            {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}년</option>)}
          </select>
          <select value={queryMonth} onChange={e => setQueryMonth(Number(e.target.value))} className="border rounded px-2 py-1 text-sm">
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}월</option>)}
          </select>
          <button onClick={fetchApiOrders} disabled={apiLoading} className="bg-blue-600 text-white px-3 py-1 rounded text-sm disabled:opacity-50">
            {apiLoading ? '조회 중...' : '조회'}
          </button>
        </div>
        {apiResult && (
          <div className={`text-sm p-3 rounded ${apiResult.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
            {apiResult.success ? (
              <>
                <p>{apiResult.monthKey}: 총 {apiResult.totalOrders.toLocaleString()}건, 매출 {apiResult.totalRevenue.toLocaleString()}원</p>
                {apiResult.detail.naver && <p className="text-xs mt-1">네이버: {apiResult.detail.naver.orders}건 / {apiResult.detail.naver.revenue.toLocaleString()}원</p>}
                {apiResult.detail.coupang && <p className="text-xs mt-1">쿠팡: {apiResult.detail.coupang.orders}건 / {apiResult.detail.coupang.revenue.toLocaleString()}원</p>}
              </>
            ) : 'API 조회 실패'}
          </div>
        )}
      </section>

      {/* 정산서 업로드 */}
      <section className="space-y-3">
        <h3 className="font-medium text-sm text-gray-700">정산서 PDF 업로드</h3>
        <FileUpload accept=".pdf" label="정산서 PDF" onFiles={handleSettlementPdfs} />
        {parsedSettlements.length > 0 && (
          <div className="bg-green-50 p-3 rounded space-y-2">
            <p className="text-sm font-medium text-green-800">파싱 결과:</p>
            {parsedSettlements.map((s, i) => (
              <p key={i} className="text-sm text-green-700">{s.month}월: {s.total?.toLocaleString()}원</p>
            ))}
            <button onClick={confirmSettlements} className="bg-green-600 text-white px-3 py-1 rounded text-xs">저장</button>
          </div>
        )}
        {parseError && <ManualSettlement month={`${new Date().getFullYear()}-${String(new Date().getMonth()).padStart(2, '0')}`} onSave={handleManualSave} />}
      </section>

      {/* 발주서 업로드 */}
      <section className="space-y-3">
        <h3 className="font-medium text-sm text-gray-700">발주서 XLSX 업로드 (대안)</h3>
        <FileUpload accept=".xlsx,.xls" label="발주서 엑셀" onFiles={handleXlsxFiles} />
        {xlsxResult && (
          <div className={`text-sm p-3 rounded ${xlsxResult.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
            {xlsxResult.success
              ? Object.entries(xlsxResult.monthly).map(([m, c]) => <p key={m}>{m}: {c}건</p>)
              : '파싱 실패'}
          </div>
        )}
      </section>

      {/* 기타 건수 */}
      <section className="space-y-3">
        <h3 className="font-medium text-sm text-gray-700">기타 건수 입력</h3>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={extraMonth}
            onChange={e => setExtraMonth(e.target.value)}
            className="border rounded px-2 py-1 text-sm"
          />
          <input
            type="number"
            value={extraCount}
            onChange={e => setExtraCount(e.target.value)}
            placeholder="건수"
            className="border rounded px-2 py-1 text-sm w-24"
          />
          <button onClick={saveExtraCount} className="bg-blue-600 text-white px-3 py-1 rounded text-sm">추가</button>
        </div>
      </section>

      {/* 견적서 */}
      <section className="space-y-3">
        <h3 className="font-medium text-sm text-gray-700">견적서 PDF</h3>
        {state.quotePdf ? (
          <div className="flex items-center gap-3">
            <span className="text-sm text-green-600">업로드됨</span>
            <button onClick={onShowQuote} className="text-blue-600 text-sm underline">보기</button>
          </div>
        ) : (
          <FileUpload accept=".pdf" multiple={false} label="견적서 PDF" onFiles={handleQuotePdf} />
        )}
      </section>

      {/* 단가 편집 */}
      <section>
        <PricingEditor />
      </section>
    </div>
  )
}
