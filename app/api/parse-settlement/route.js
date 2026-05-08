import { createRequire } from 'node:module'
import { NextResponse } from 'next/server'

const require = createRequire(import.meta.url)

export const runtime = 'nodejs'

function parseSettlementText(text) {
  if (!text) return null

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

  const extractAmount = (line) => {
    const numbers = line.match(/[\d,]+/g)
    if (!numbers || numbers.length === 0) return 0
    return parseNum(numbers[numbers.length - 1])
  }

  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  let taxiTotal = 0
  const boxBreakdown = {}

  for (const line of lines) {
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
    } else if (line.match(/반품/)) {
      taxiTotal += extractAmount(line)
    } else if (line.match(/제주도|도서산간/)) {
      taxiTotal += extractAmount(line)
    } else if (line.match(/보관비/) && !line.match(/택배/)) {
      items['보관비'] = extractAmount(line)
    } else if (line.match(/입고비/)) {
      items['입고비'] = extractAmount(line)
    } else if (line.match(/검수비/)) {
      items['검수비'] = extractAmount(line)
    } else if (line.match(/반출비/)) {
      items['반출비'] = extractAmount(line)
    } else if (line.match(/스티커/)) {
      items['스티커작업비'] = extractAmount(line)
    } else if (line.match(/포장작업비|포장비/)) {
      items['포장작업비'] = extractAmount(line)
    } else if (line.match(/합포비/)) {
      items['합포비'] = extractAmount(line)
    } else if (line.match(/WMS/i)) {
      items['WMS이용비'] = extractAmount(line)
    } else if (line.match(/부가세/)) {
      items['부가세'] = extractAmount(line)
    } else if (line.match(/총\s*계/)) {
      total = extractAmount(line)
    }
  }

  items['택배비'] = taxiTotal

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

export async function POST(request) {
  try {
    const formData = await request.formData()
    const files = formData.getAll('files')

    if (!files || files.length === 0) {
      return NextResponse.json({ success: false, error: '파일이 없습니다' }, { status: 400 })
    }

    const pdfParse = require('pdf-parse')
    const results = []

    for (const file of files) {
      try {
        const buffer = Buffer.from(await file.arrayBuffer())
        const data = await pdfParse(buffer)
        const text = data.text
        const parsed = parseSettlementText(text)

        if (parsed) {
          results.push({ filename: file.name, ...parsed })
        } else {
          results.push({ filename: file.name, error: '파싱 실패', rawText: text.slice(0, 500) })
        }
      } catch (fileErr) {
        results.push({ filename: file.name, error: fileErr.message })
      }
    }

    return NextResponse.json({ success: true, results })
  } catch (err) {
    console.error('정산서 파싱 에러:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
