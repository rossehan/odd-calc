import { createRequire } from 'node:module'
import { NextResponse } from 'next/server'
const require = createRequire(import.meta.url)
const bcrypt = require('bcryptjs')
const { ProxyAgent, fetch: undiciFetch } = require('undici')

export const runtime = 'nodejs'

export async function GET() {
  const clientId = process.env.NAVER_CLIENT_ID || ''
  const clientSecret = process.env.NAVER_CLIENT_SECRET || ''
  const proxyUrl = process.env.PROXY_URL || ''

  // Fixed test: same input always → compare hashes across platforms
  const testHash = bcrypt.hashSync('test123', clientSecret)

  // Actual token attempt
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

  // Test with proxy
  let proxyResult = 'no proxy'
  if (proxyUrl) {
    try {
      const dispatcher = new ProxyAgent(proxyUrl)
      const res = await undiciFetch(
        'https://api.commerce.naver.com/external/v1/oauth2/token',
        { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params.toString(), dispatcher }
      )
      proxyResult = await res.json()
    } catch (e) {
      proxyResult = { error: e.message }
    }
  }

  let bcryptPath, bcryptVersion
  try {
    bcryptPath = require.resolve('bcryptjs')
    bcryptVersion = require('bcryptjs/package.json').version
  } catch (e) {
    bcryptPath = 'resolve failed'
    bcryptVersion = e.message
  }

  return NextResponse.json({
    bcryptPath,
    bcryptVersion,
    testHash,
    hashed_full: hashed,
    has_proxy: !!proxyUrl,
    proxyResult,
  })
}
