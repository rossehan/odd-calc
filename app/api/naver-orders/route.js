import { getNaverAccessToken, getFetch, NAVER_API_BASE } from '@/lib/naverAuth'
import { NextResponse } from 'next/server'

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const year = parseInt(searchParams.get('year') || new Date().getFullYear())
    const month = parseInt(searchParams.get('month') || new Date().getMonth() + 1)

    const token = await getNaverAccessToken()
    const pFetch = getFetch()

    const from = new Date(year, month - 1, 1)
    const to = new Date(year, month, 0, 23, 59, 59)

    let allOrders = []

    // 7일 단위로 청크 조회 (네이버 API 범위 제한 대응)
    let chunkStart = new Date(from)
    while (chunkStart <= to) {
      let chunkEnd = new Date(chunkStart)
      chunkEnd.setDate(chunkEnd.getDate() + 6)
      if (chunkEnd > to) chunkEnd = to

      const params = new URLSearchParams({
        lastChangedFrom: chunkStart.toISOString(),
        lastChangedTo: chunkEnd.toISOString(),
        lastChangedType: 'DELIVERED',
        limitCount: '300',
      })

      const res = await pFetch(
        `${NAVER_API_BASE}/pay-order/seller/product-orders/last-changed-statuses?${params}`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      const data = await res.json()

      if (data.data?.lastChangeStatuses) {
        allOrders.push(...data.data.lastChangeStatuses)
      }

      chunkStart.setDate(chunkStart.getDate() + 7)
    }

    // 주문 상세 조회 (금액 포함)
    const orderIds = allOrders.map(o => o.productOrderId)
    let totalRevenue = 0
    const batchSize = 50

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
          totalRevenue += item.productOrder?.totalPaymentAmount || 0
        }
      }
    }

    return NextResponse.json({
      success: true,
      month: `${year}-${String(month).padStart(2, '0')}`,
      count: orderIds.length,
      revenue: totalRevenue,
    })
  } catch (err) {
    console.error('네이버 주문 조회 에러:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
