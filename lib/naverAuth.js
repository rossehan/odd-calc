import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)

const NAVER_API_BASE = 'https://api.commerce.naver.com/external/v1'

export function getFetch() {
  if (process.env.PROXY_URL) {
    const { ProxyAgent, fetch: proxyFetch } = require('undici')
    const dispatcher = new ProxyAgent(process.env.PROXY_URL)
    return (url, opts = {}) => proxyFetch(url, { ...opts, dispatcher })
  }
  return globalThis.fetch
}

export async function getNaverAccessToken() {
  const clientId = process.env.NAVER_CLIENT_ID
  const clientSecret = process.env.NAVER_CLIENT_SECRET
  if (!clientId || !clientSecret) throw new Error('네이버 API 키가 설정되지 않았습니다')

  // createRequire로 Node.js 네이티브 로딩 — Next.js 번들링 완전 우회
  const bcrypt = require('bcryptjs')

  const timestamp = Date.now()
  const password = `${clientId}_${timestamp}`
  const hashed = bcrypt.hashSync(password, clientSecret)
  const signature = Buffer.from(hashed).toString('base64')

  const params = new URLSearchParams({
    client_id: clientId,
    timestamp: String(timestamp),
    client_secret_sign: signature,
    grant_type: 'client_credentials',
    type: 'SELF',
  })

  const pFetch = await getFetch()
  const res = await pFetch(`${NAVER_API_BASE}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`네이버 토큰 발급 실패 (${res.status}): ${text}`)
  }

  const data = await res.json()
  if (!data.access_token) throw new Error('네이버 토큰 발급 실패')
  return data.access_token
}

export { NAVER_API_BASE }
