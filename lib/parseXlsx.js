/**
 * 발주서 파일명에서 날짜와 수정자(추가/수정) 추출
 */
export function parseDateFromFilename(filename) {
  const match = filename.match(/^(\d{2})\.(\d{2})\.(\d{2})/)

  if (!match) {
    const shortMatch = filename.match(/^(\d{2})\.(\d{2})\s/)
    if (!shortMatch) return null
    const mm = parseInt(shortMatch[1])
    const dd = parseInt(shortMatch[2])
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null
    const result = { year: 2025, month: mm, day: dd }
    if (filename.includes('추가')) result.modifier = 'add'
    else if (filename.includes('수정')) result.modifier = 'replace'
    return result
  }

  const first = parseInt(match[1])
  const second = parseInt(match[2])
  const third = parseInt(match[3])

  let year, month, day

  if (first >= 25) {
    year = 2000 + first
    month = second
    day = third
  } else if (first <= 12) {
    year = 2025
    month = first
    day = second
  } else {
    return null
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const result = { year, month, day }
  if (filename.includes('추가')) result.modifier = 'add'
  else if (filename.includes('수정')) result.modifier = 'replace'
  return result
}

/**
 * 발주서 파일 목록을 월별 건수로 집계
 */
export function aggregateOrders(files) {
  const dailyMap = {}

  const sorted = [...files].sort((a, b) => {
    const aHasMod = a.filename.includes('수정') || a.filename.includes('추가')
    const bHasMod = b.filename.includes('수정') || b.filename.includes('추가')
    return aHasMod - bHasMod
  })

  for (const file of sorted) {
    const parsed = parseDateFromFilename(file.filename)
    if (!parsed) continue

    const dateKey = `${parsed.year}-${String(parsed.month).padStart(2, '0')}-${String(parsed.day).padStart(2, '0')}`

    if (parsed.modifier === 'replace') {
      dailyMap[dateKey] = file.rowCount
    } else if (parsed.modifier === 'add') {
      dailyMap[dateKey] = (dailyMap[dateKey] || 0) + file.rowCount
    } else {
      dailyMap[dateKey] = (dailyMap[dateKey] || 0) + file.rowCount
    }
  }

  const monthlyMap = {}
  for (const [dateKey, count] of Object.entries(dailyMap)) {
    const monthKey = dateKey.slice(0, 7)
    monthlyMap[monthKey] = (monthlyMap[monthKey] || 0) + count
  }

  return monthlyMap
}

/**
 * XLSX 파일에서 데이터 행 수를 카운트 (헤더 제외)
 */
export function countXlsxRows(arrayBuffer) {
  const XLSX = require('xlsx')
  const wb = XLSX.read(arrayBuffer, { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  const data = XLSX.utils.sheet_to_json(ws, { header: 1 })
  const dataRows = data.slice(1).filter(row =>
    row.some(cell => cell !== null && cell !== undefined && cell !== '')
  )
  return dataRows.length
}
