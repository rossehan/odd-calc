const KEYS = {
  PRICING: 'oddCalc_pricing',
  SETTLEMENTS: 'oddCalc_settlements',
  EXTRA_ORDERS: 'oddCalc_extraOrders',
  API_ORDERS: 'oddCalc_apiOrders',
  ONBOARDED: 'oddCalc_onboarded',
  QUOTE_PDF: 'oddCalc_quotePdf',
}

const DEFAULT_PRICING = {
  '택배비_소': 2250,
  '택배비_중': 2550,
  '택배비_대': 3000,
  '택배비_특대': 4900,
  '택배비_특대2': 5850,
  '택배비_이형': 3000,
  '포장작업비': 500,
  'WMS이용비': 30000,
  '보관비_월추정': 0,
  '입고비_월추정': 0,
  '스티커작업비_월추정': 0,
  '합포비_건당': 0,
}

function getJson(key, fallback = {}) {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function setJson(key, value) {
  if (typeof window === 'undefined') return
  localStorage.setItem(key, JSON.stringify(value))
}

export const storage = {
  getPricing() {
    return { ...DEFAULT_PRICING, ...getJson(KEYS.PRICING) }
  },
  setPricing(pricing) {
    setJson(KEYS.PRICING, pricing)
  },
  getSettlements() {
    return getJson(KEYS.SETTLEMENTS)
  },
  setSettlement(month, data) {
    const all = this.getSettlements()
    all[month] = data
    setJson(KEYS.SETTLEMENTS, all)
  },
  getExtraOrders() {
    return getJson(KEYS.EXTRA_ORDERS)
  },
  setExtraOrders(month, count) {
    const all = this.getExtraOrders()
    all[month] = count
    setJson(KEYS.EXTRA_ORDERS, all)
  },
  getApiOrders() {
    return getJson(KEYS.API_ORDERS)
  },
  setApiOrders(month, data) {
    const all = this.getApiOrders()
    all[month] = data
    setJson(KEYS.API_ORDERS, all)
  },
  isOnboarded() {
    return getJson(KEYS.ONBOARDED, false)
  },
  setOnboarded(val) {
    setJson(KEYS.ONBOARDED, val)
  },
  getQuotePdf() {
    if (typeof window === 'undefined') return null
    return localStorage.getItem(KEYS.QUOTE_PDF) || null
  },
  setQuotePdf(base64) {
    if (typeof window === 'undefined') return
    localStorage.setItem(KEYS.QUOTE_PDF, base64)
  },
}
