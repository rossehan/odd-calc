'use client'

export default function HeroCard({ amount, monthLabel, progress, subText }) {
  return (
    <div className="bg-gradient-to-br from-gray-900 to-gray-800 text-white rounded-2xl p-8 text-center">
      <p className="text-gray-400 text-sm">{monthLabel || '예상 물류비'}</p>
      <p className="text-4xl font-extrabold mt-2">
        {amount != null ? `${amount.toLocaleString()}원` : '-'}
      </p>
      {subText && (
        <p className="text-gray-400 text-sm mt-2">{subText}</p>
      )}
      {progress != null && (
        <div className="mt-4 mx-auto max-w-xs">
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>월 진행률</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 rounded-full transition-all"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
