import { buildCoupangAuth, getFetch, toKstIsoString } from '@/lib/coupangAuth'
import { NextResponse } from 'next/server'

const COUPANG_HOST = 'https://api-gateway.coupang.com'

async function fetchCoupangDelivered(vendorId, from, to) {
  const pFetch = getFetch()
  let allOrders = []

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
    const data = await res.json()

    if (data.data) {
      for (const sheet of data.data) {
        for (const item of sheet.orderItems || []) {
          allOrders.push({
            orderId: sheet.orderId,
            amount: Number(item.orderPrice) || 0,
            quantity: Number(item.shippingCount) || 1,
          })
        }
      }
    }

    chunkStart.setDate(chunkStart.getDate() + 7)
  }

  return allOrders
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

    const count = orders.length
    const revenue = orders.reduce((sum, o) => sum + o.amount, 0)

    return NextResponse.json({
      success: true,
      month: `${year}-${String(month).padStart(2, '0')}`,
      orderCount: count,
      revenue,
    })
  } catch (err) {
    console.error('쿠팡 주문 조회 에러:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
