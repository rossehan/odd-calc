'use client'

export default function HeroCard({ amount, monthLabel }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border p-8 text-center">
      <p className="text-gray-500 text-sm">{monthLabel || '다음달'} 예상 물류비</p>
      <p className="text-5xl font-bold text-gray-900 mt-2">
        {amount != null ? `${amount.toLocaleString()}원` : '-'}
      </p>
    </div>
  )
}
