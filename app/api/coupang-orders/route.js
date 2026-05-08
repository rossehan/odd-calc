import { buildCoupangAuth, getFetch, toKstIsoString } from '@/lib/coupangAuth'
import { buildDailySummary, classifyProduct } from '@/lib/boxRules'
import { NextResponse } from 'next/server'

const COUPANG_HOST = 'https://api-gateway.coupang.com'

async function fetchCoupangDelivered(vendorId, from, to) {
  const pFetch = getFetch()
  const orderMap = {}

  let chunkStart = new Date(from)
  while (chunkStart <= to) {
    let chunkEnd = new Date(chunkStart)
    chunkEnd.setDate(chunkEnd.getDate() + 6)
    if (chunkEnd > to) chunkEnd = to

    const createdAtFrom = toKstIsoString(chunkStart).slice(0, 10)
    const createdAtTo = toKstIsoString(chunkEnd).slice(0, 10)

    const path = `/v2/providers/openapi/apis/api/v4/vendors/${vendorId}/ordersheets`
    const query = `createdAtFrom=${createdAtFrom}&createdAtTo=${createdAtTo}&status=FINAL_DELIVERY&maxPerPage=50`

    const auth = buildCoupangAuth({ method: 'GET', path, query })

    const res = await pFetch(`${COUPANG_HOST}${path}?${query}`, {
      headers: { Authorization: auth },
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      console.error(`쿠팡 API ${res.status}: ${text.slice(0, 200)}`)
      chunkStart.setDate(chunkStart.getDate() + 7)
      continue
    }
    const text = await res.text()
    if (!text) { chunkStart.setDate(chunkStart.getDate() + 7); continue }
    const data = JSON.parse(text)

    if (data.data) {
      for (const sheet of data.data) {
        const orderId = sheet.orderId
        const date = toKstIsoString(new Date(sheet.orderedAt)).slice(0, 10)
        if (!orderMap[orderId]) {
          orderMap[orderId] = { orderId, date, items: [], totalQty: 0, amount: 0 }
        }
        for (const item of sheet.orderItems || []) {
          const qty = Number(item.shippingCount) || 1
          orderMap[orderId].items.push({
            name: item.vendorItemName || '',
            qty,
            amount: Number(item.orderPrice) || 0,
          })
          orderMap[orderId].totalQty += qty
          orderMap[orderId].amount += Number(item.orderPrice) || 0
        }
      }
    }

    chunkStart.setDate(chunkStart.getDate() + 7)
  }

  return Object.values(orderMap)
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const year = parseInt(searchParams.get('year') || new Date().getFullYear())
    const month = parseInt(searchParams.get('month') || new Date().getMonth() + 1)
    const vendorId = process.env.COUPANG_VENDOR_ID

    if (!vendorId) throw new Error('COUPANG_VENDOR_ID가 설정되지 않았습니다')

    const from = new Date(year, month - 1, 1)
    const to = new Date(year, month, 0, 23, 59, 59)

    const orders = await fetchCoupangDelivered(vendorId, from, to)
    const dailySummary = buildDailySummary(orders)

    const count = orders.length
    const revenue = orders.reduce((sum, o) => sum + o.amount, 0)

    return NextResponse.json({
      success: true,
      month: `${year}-${String(month).padStart(2, '0')}`,
      orderCount: count,
      revenue,
      dailySummary,
    })
  } catch (err) {
    console.error('쿠팡 주문 조회 에러:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
