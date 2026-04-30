'use client'

export default function PdfViewerModal({ base64, onClose }) {
  if (!base64) return null

  const dataUrl = `data:application/pdf;base64,${base64}`

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-xl w-[90vw] h-[85vh] overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center p-3 border-b">
          <h3 className="font-bold">견적서 원본</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
        </div>
        <iframe src={dataUrl} className="w-full h-full" title="견적서" />
      </div>
    </div>
  )
}
