import { storage } from '@/lib/storage'

beforeEach(() => {
  localStorage.clear()
})

describe('storage', () => {
  test('getPricing returns defaults when empty', () => {
    const pricing = storage.getPricing()
    expect(pricing['택배비_소']).toBe(2250)
    expect(pricing['WMS이용비']).toBe(30000)
    expect(pricing['포장작업비']).toBe(500)
  })

  test('setPricing saves and retrieves', () => {
    storage.setPricing({ '택배비_소': 3000 })
    expect(storage.getPricing()['택배비_소']).toBe(3000)
  })

  test('getSettlements returns empty object when no data', () => {
    expect(storage.getSettlements()).toEqual({})
  })

  test('setSettlement saves monthly data', () => {
    const data = { '택배비': 28500, '보관비': 558000 }
    storage.setSettlement('2026-03', data)
    expect(storage.getSettlements()['2026-03']).toEqual(data)
  })

  test('getExtraOrders returns empty object when no data', () => {
    expect(storage.getExtraOrders()).toEqual({})
  })

  test('setExtraOrders saves monthly count', () => {
    storage.setExtraOrders('2026-03', 5)
    expect(storage.getExtraOrders()['2026-03']).toBe(5)
  })

  test('isOnboarded returns false initially', () => {
    expect(storage.isOnboarded()).toBe(false)
  })

  test('setOnboarded sets flag', () => {
    storage.setOnboarded(true)
    expect(storage.isOnboarded()).toBe(true)
  })

  test('getQuotePdf returns null initially', () => {
    expect(storage.getQuotePdf()).toBeNull()
  })

  test('setQuotePdf saves base64 data', () => {
    storage.setQuotePdf('base64string...')
    expect(storage.getQuotePdf()).toBe('base64string...')
  })
})
