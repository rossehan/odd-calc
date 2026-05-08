import { getNaverAccessToken, getFetch, NAVER_API_BASE } from '@/lib/naverAuth'
import { buildDailySummary } from '@/lib/boxRules'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const year = parseInt(searchParams.get('year') || new Date().getFullYear())
    const month = parseInt(searchParams.get('month') || new Date().getMonth() + 1)

    let token
    try {
      token = await getNaverAccessToken()
    } catch (tokenErr) {
      return NextResponse.json({ success: false, error: `토큰 발급 실패: ${tokenErr.message}` }, { status: 500 })
    }
    const pFetch = getFetch()

    const from = new Date(year, month - 1, 1)
    const to = new Date(year, month, 0, 23, 59, 59)

    const orderMap = new Map()

    // 배송완료 + 구매확정 모두 조회 (오래된 주문은 구매확정으로 넘어감)
    const statuses = ['PAYED', 'DELIVERING', 'DELIVERED', 'PURCHASE_DECIDED']

    for (const status of statuses) {
      let chunkStart = new Date(from)
      while (chunkStart <= to) {
        let chunkEnd = new Date(chunkStart)
        chunkEnd.setDate(chunkEnd.getDate() + 6)
        if (chunkEnd > to) chunkEnd = to

        const params = new URLSearchParams({
          lastChangedFrom: chunkStart.toISOString(),
          lastChangedTo: chunkEnd.toISOString(),
          lastChangedType: status,
          limitCount: '300',
        })

        const res = await pFetch(
          `${NAVER_API_BASE}/pay-order/seller/product-orders/last-changed-statuses?${params}`,
          { headers: { Authorization: `Bearer ${token}` } }
        )
        const data = await res.json()

        if (data.data?.lastChangeStatuses) {
          for (const o of data.data.lastChangeStatuses) {
            orderMap.set(o.productOrderId, o) // 중복 제거
          }
        }

        chunkStart.setDate(chunkStart.getDate() + 7)
      }
    }

    const allOrders = Array.from(orderMap.values())

    // 주문 상세 조회 (금액 포함)
    const orderIds = allOrders.map(o => o.productOrderId)
    let totalRevenue = 0
    const batchSize = 50

    const groupedOrders = {}

    for (let i = 0; i < orderIds.length; i += batchSize) {
      const batch = orderIds.slice(i, i + batchSize)
      const detailRes = await pFetch(
        `${NAVER_API_BASE}/pay-order/seller/product-orders/query`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ productOrderIds: batch }),
        }
      )
      const detailData = await detailRes.json()
      if (detailData.data) {
        for (const item of detailData.data) {
          const po = item.productOrder
          if (!po) continue
          totalRevenue += po.totalPaymentAmount || 0

          const groupKey = po.orderId || `${po.ordererName}_${(po.paymentDate || '').slice(0, 10)}`
          const date = (po.paymentDate || '').slice(0, 10)
          if (!groupedOrders[groupKey]) {
            groupedOrders[groupKey] = { orderId: groupKey, date, items: [], totalQty: 0, amount: 0 }
          }
          const qty = po.quantity || 1
          groupedOrders[groupKey].items.push({
            name: po.productName || '',
            qty,
            amount: po.totalPaymentAmount || 0,
          })
          groupedOrders[groupKey].totalQty += qty
          groupedOrders[groupKey].amount += po.totalPaymentAmount || 0
        }
      }
    }

    const groupedList = Object.values(groupedOrders)
    const dailySummary = buildDailySummary(groupedList)

    return NextResponse.json({
      success: true,
      month: `${year}-${String(month).padStart(2, '0')}`,
      orderCount: groupedList.length,
      revenue: totalRevenue,
      dailySummary,
    })
  } catch (err) {
    console.error('네이버 주문 조회 에러:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
