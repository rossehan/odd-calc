'use client'
import { useCallback } from 'react'

export default function FileUpload({ accept, multiple = true, onFiles, label }) {
  const handleDrop = useCallback((e) => {
    e.preventDefault()
    const files = Array.from(e.dataTransfer.files)
    onFiles(files)
  }, [onFiles])

  const handleChange = useCallback((e) => {
    const files = Array.from(e.target.files)
    onFiles(files)
  }, [onFiles])

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
      className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors cursor-pointer"
    >
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleChange}
        className="hidden"
        id={`upload-${label}`}
      />
      <label htmlFor={`upload-${label}`} className="cursor-pointer">
        <p className="text-gray-500 text-lg">{label}</p>
        <p className="text-gray-400 text-sm mt-1">드래그앤드롭 또는 클릭하여 선택</p>
      </label>
    </div>
  )
}
