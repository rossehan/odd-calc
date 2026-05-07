'use client'
import { useState } from 'react'
import { useApp } from '@/context/AppContext'
import FileUpload from './FileUpload'
import ManualSettlement from './ManualSettlement'
// PDF 파싱은 서버 API 사용

export default function Onboarding() {
  const { state, dispatch } = useApp()
  const [step, setStep] = useState(1)
  const [apiStatus, setApiStatus] = useState({ naver: null, coupang: null })
  const [apiChecking, setApiChecking] = useState(false)
  const [parsedSettlements, setParsedSettlements] = useState([])
  const [parseError, setParseError] = useState(false)

  const checkApi = async () => {
    setApiChecking(true)
    try {
      const year = new Date().getFullYear()
      const month = new Date().getMonth() + 1
      const [nRes, cRes] = await Promise.allSettled([
        fetch(`/api/naver-orders?year=${year}&month=${month}`).then(r => r.json()),
        fetch(`/api/coupang-orders?year=${year}&month=${month}`).then(r => r.json()),
      ])
      setApiStatus({
        naver: nRes.status === 'fulfilled' && nRes.value?.success,
        coupang: cRes.status === 'fulfilled' && cRes.value?.success,
      })
    } catch {
      setApiStatus({ naver: false, coupang: false })
    }
    setApiChecking(false)
  }

  const handleSettlementFiles = async (files) => {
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
    setStep(3)
  }

  const handleManualSave = (month, data) => {
    dispatch({ type: 'SET_SETTLEMENT', month, payload: data })
    setParseError(false)
    setStep(3)
  }

  const finishOnboarding = () => {
    dispatch({ type: 'SET_ONBOARDED', payload: true })
  }

  const steps = [
    { num: 1, label: 'API 연결' },
    { num: 2, label: '정산서 업로드' },
    { num: 3, label: '단가 확인' },
  ]

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">ODD 물류비 계산기</h1>

      <div className="flex items-center gap-4 mb-8">
        {steps.map((s) => (
          <div key={s.num} className={`flex items-center gap-2 ${step >= s.num ? 'text-blue-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold
              ${step >= s.num ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}>
              {s.num}
            </div>
            <span className="text-sm font-medium">{s.label}</span>
          </div>
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <p className="text-gray-600">네이버/쿠팡 API 연결을 확인합니다.</p>
          <button onClick={checkApi} disabled={apiChecking} className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50">
            {apiChecking ? '확인 중...' : '연결 확인'}
          </button>
          {apiStatus.naver !== null && (
            <div className="space-y-2 mt-4 bg-gray-50 p-4 rounded-lg">
              <p className={apiStatus.naver ? 'text-green-600' : 'text-red-500'}>
                네이버: {apiStatus.naver ? 'OK 연결됨' : 'X 연결 안 됨'}
              </p>
              <p className={apiStatus.coupang ? 'text-green-600' : 'text-red-500'}>
                쿠팡: {apiStatus.coupang ? 'OK 연결됨' : 'X 연결 안 됨'}
              </p>
            </div>
          )}
          <div className="flex gap-3 mt-4">
            <button onClick={() => setStep(2)} className="bg-blue-600 text-white px-4 py-2 rounded">다음</button>
            <button onClick={() => setStep(2)} className="text-gray-500 px-4 py-2">건너뛰기</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <p className="text-gray-600">정산서 PDF를 업로드해주세요 (최소 1개).</p>
          <FileUpload accept=".pdf" label="정산서 PDF" onFiles={handleSettlementFiles} />

          {parsedSettlements.length > 0 && (
            <div className="bg-green-50 p-4 rounded-lg space-y-2">
              <p className="font-medium text-green-800">파싱 완료 - 확인해주세요:</p>
              {parsedSettlements.map((s, i) => (
                <div key={i} className="text-sm text-green-700">
                  {s.month}월: 총계 {s.total?.toLocaleString()}원
                  (택배비 {s.items['택배비']?.toLocaleString()}, 보관비 {s.items['보관비']?.toLocaleString()})
                </div>
              ))}
              <button onClick={confirmSettlements} className="bg-green-600 text-white px-4 py-2 rounded text-sm">
                확인, 다음으로
              </button>
            </div>
          )}

          {parseError && (
            <ManualSettlement month={`${new Date().getFullYear()}-03`} onSave={handleManualSave} />
          )}

          {parsedSettlements.length === 0 && !parseError && (
            <button onClick={() => setStep(3)} className="text-gray-500 text-sm underline mt-2">
              나중에 업로드
            </button>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <p className="text-gray-600">기본 단가를 확인해주세요.</p>
          <div className="bg-white rounded-lg border p-4 space-y-2">
            {Object.entries(state.pricing).map(([key, val]) => (
              <div key={key} className="flex justify-between text-sm">
                <span className="text-gray-600">{key}</span>
                <span className="font-medium">{val.toLocaleString()}원</span>
              </div>
            ))}
          </div>
          <button onClick={finishOnboarding} className="bg-blue-600 text-white px-6 py-3 rounded text-lg font-medium w-full">
            시작하기
          </button>
        </div>
      )}
    </div>
  )
}
