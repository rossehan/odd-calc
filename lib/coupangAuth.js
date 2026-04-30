import crypto from 'crypto'
import { ProxyAgent, fetch as proxyFetch } from 'undici'

export function getFetch() {
  if (process.env.PROXY_URL) {
    const dispatcher = new ProxyAgent(process.env.PROXY_URL)
    return (url, opts = {}) => proxyFetch(url, { ...opts, dispatcher })
  }
  return globalThis.fetch
}

export function buildCoupangAuth({ method, path, query }) {
  const accessKey = process.env.COUPANG_ACCESS_KEY
  const secretKey = process.env.COUPANG_SECRET_KEY
  if (!accessKey || !secretKey) throw new Error('쿠팡 API 키가 설정되지 않았습니다')

  const now = new Date()
  const signedDate = now.toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
    .slice(2)

  const message = signedDate + method + path + (query || '')
  const signature = crypto
    .createHmac('sha256', secretKey)
    .update(message)
    .digest('hex')

  return `CEA algorithm=HmacSHA256, access-key=${accessKey}, signed-date=${signedDate}, signature=${signature}`
}

export function toKstIsoString(date) {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000)
  return kst.toISOString().slice(0, 19)
}
