/**
 * 정산서 PDF에서 추출된 텍스트를 파싱하여 항목별 금액을 반환.
 * 고고창고 정산표 양식 기준.
 */
export function parseSettlementText(text) {
  if (!text) return null

  // "3월 정산표" or "3월 정산" 패턴
  const monthMatch = text.match(/(\d{1,2})\s*월\s*정산/)
  if (!monthMatch) return null
  const month = parseInt(monthMatch[1])

  const items = {}
  let total = 0

  const parseNum = (s) => {
    const cleaned = s.replace(/,/g, '').trim()
    const n = parseInt(cleaned)
    return isNaN(n) ? 0 : n
  }

  // 각 행에서 마지막 숫자(금액)를 추출
  const extractAmount = (line) => {
    const numbers = line.match(/[\d,]+/g)
    if (!numbers || numbers.length === 0) return 0
    return parseNum(numbers[numbers.length - 1])
  }

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)

  let taxiTotal = 0
  const boxBreakdown = {}

  for (const line of lines) {
    // 택배비용 (소/중/대/특대/이형 등)
    if (line.match(/택배비용/)) {
      taxiTotal += extractAmount(line)
      const boxMatch = line.match(/택배비용\s*-\s*(소|중|대|특대2|특대|이형)/)
      if (boxMatch) {
        const size = boxMatch[1]
        const afterSize = line.slice(line.indexOf(boxMatch[0]) + boxMatch[0].length)
        const countMatch = afterSize.match(/^\s+(\d+)/)
        const count = countMatch ? parseInt(countMatch[1]) : 0
        if (count > 0) {
          boxBreakdown[size] = count
        }
      }
    }
    // 반품
    else if (line.match(/반품/)) {
      taxiTotal += extractAmount(line)
    }
    // 제주도/도서산간
    else if (line.match(/제주도|도서산간/)) {
      taxiTotal += extractAmount(line)
    }
    // 보관비
    else if (line.match(/보관비/) && !line.match(/택배/)) {
      items['보관비'] = extractAmount(line)
    }
    // 입고비
    else if (line.match(/입고비/)) {
      items['입고비'] = extractAmount(line)
    }
    // 검수비
    else if (line.match(/검수비/)) {
      items['검수비'] = extractAmount(line)
    }
    // 반출비
    else if (line.match(/반출비/)) {
      items['반출비'] = extractAmount(line)
    }
    // 스티커작업비
    else if (line.match(/스티커/)) {
      items['스티커작업비'] = extractAmount(line)
    }
    // 포장작업비
    else if (line.match(/포장작업비|포장비/)) {
      items['포장작업비'] = extractAmount(line)
    }
    // 합포비
    else if (line.match(/합포비/)) {
      items['합포비'] = extractAmount(line)
    }
    // WMS이용비
    else if (line.match(/WMS/i)) {
      items['WMS이용비'] = extractAmount(line)
    }
    // 부가세
    else if (line.match(/부가세/)) {
      items['부가세'] = extractAmount(line)
    }
    // 총계
    else if (line.match(/총\s*계/)) {
      total = extractAmount(line)
    }
  }

  items['택배비'] = taxiTotal

  // 0인 항목 제거
  for (const k of Object.keys(items)) {
    if (!items[k]) delete items[k]
  }

  if (total === 0 && Object.keys(items).length === 0) return null

  const result = { month, items, total }
  if (Object.keys(boxBreakdown).length > 0) {
    result.boxBreakdown = boxBreakdown
  }
  return result
}

/**
 * PDF 파일 (ArrayBuffer)에서 텍스트를 추출.
 * 브라우저에서만 실행 (pdf.js 사용).
 * 테이블 PDF에서도 행 단위로 텍스트를 재구성.
 */
export async function extractPdfText(arrayBuffer) {
  const pdfjsLib = await import('pdfjs-dist')
  pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  let fullText = ''

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()

    // Y좌표 기준으로 같은 행의 텍스트를 그룹핑
    const rows = new Map()
    for (const item of content.items) {
      if (!item.str || !item.str.trim()) continue
      // Y좌표를 반올림하여 같은 행으로 묶기 (소수점 차이 허용)
      const y = Math.round(item.transform[5])
      if (!rows.has(y)) rows.set(y, [])
      rows.get(y).push({ x: item.transform[4], text: item.str })
    }

    // Y좌표 내림차순 정렬 (위에서 아래로), 각 행 내에서 X좌표 오름차순
    const sortedYs = [...rows.keys()].sort((a, b) => b - a)
    for (const y of sortedYs) {
      const rowItems = rows.get(y).sort((a, b) => a.x - b.x)
      const lineText = rowItems.map(r => r.text).join(' ')
      fullText += lineText + '\n'
    }
  }

  return fullText
}
