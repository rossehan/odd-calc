/**
 * 정산서 PDF에서 추출된 텍스트를 파싱하여 항목별 금액을 반환.
 */
export function parseSettlementText(text) {
  if (!text) return null

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)

  const monthMatch = text.match(/(\d{1,2})월\s*정산/)
  if (!monthMatch) return null
  const month = parseInt(monthMatch[1])

  const items = {}
  let total = 0

  const parseNum = (s) => {
    const cleaned = s.replace(/,/g, '').trim()
    const n = parseInt(cleaned)
    return isNaN(n) ? 0 : n
  }

  const extractAmount = (line) => {
    const numbers = line.match(/[\d,]+/g)
    if (!numbers || numbers.length === 0) return 0
    return parseNum(numbers[numbers.length - 1])
  }

  let taxiTotal = 0

  for (const line of lines) {
    if (line.includes('택배비용')) {
      taxiTotal += extractAmount(line)
    } else if (line.includes('반품')) {
      taxiTotal += extractAmount(line)
    } else if (line.includes('제주도') || line.includes('도서산간')) {
      taxiTotal += extractAmount(line)
    } else if (line.includes('보관비')) {
      items['보관비'] = extractAmount(line)
    } else if (line.includes('입고비')) {
      items['입고비'] = extractAmount(line)
    } else if (line.includes('검수비')) {
      items['검수비'] = extractAmount(line)
    } else if (line.includes('반출비')) {
      items['반출비'] = extractAmount(line)
    } else if (line.includes('스티커')) {
      items['스티커작업비'] = extractAmount(line)
    } else if (line.includes('합포비')) {
      items['합포비'] = extractAmount(line)
    } else if (line.includes('WMS')) {
      items['WMS이용비'] = extractAmount(line)
    } else if (line.includes('부가세')) {
      items['부가세'] = extractAmount(line)
    } else if (line.includes('총') && line.includes('계')) {
      total = extractAmount(line)
    }
  }

  items['택배비'] = taxiTotal

  if (total === 0 && Object.keys(items).length === 0) return null

  return { month, items, total }
}

/**
 * PDF 파일 (ArrayBuffer)에서 텍스트를 추출.
 * 브라우저에서만 실행 (pdf.js 사용).
 */
export async function extractPdfText(arrayBuffer) {
  const pdfjsLib = await import('pdfjs-dist')
  pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  let fullText = ''

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    const pageText = content.items.map(item => item.str).join(' ')
    fullText += pageText + '\n'
  }

  return fullText
}
