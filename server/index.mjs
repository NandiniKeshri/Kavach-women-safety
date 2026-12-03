import { createServer } from 'node:http'
import { timingSafeEqual } from 'node:crypto'

const port = Number(process.env.PORT || 3001)
const allowedOrigin = process.env.SOS_ALLOWED_ORIGIN
const allowedRecipients = new Set((process.env.SOS_ALLOWED_RECIPIENTS || '').split(',').map((value) => value.trim()).filter(Boolean))
const limits = new Map()

function json(res, status, body, origin) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(origin ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } : {}),
  })
  res.end(JSON.stringify(body))
}

function sameSecret(provided, expected) {
  if (!provided || !expected) return false
  const left = Buffer.from(provided)
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 12_000) {
        reject(new Error('Request too large'))
        req.destroy()
      }
    })
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')) } catch { reject(new Error('Invalid JSON')) }
    })
    req.on('error', reject)
  })
}

async function sendSms(to, body) {
  const sid = process.env.TWILIO_ACCOUNT_SID
  const token = process.env.TWILIO_AUTH_TOKEN
  const from = process.env.TWILIO_FROM_NUMBER
  if (!sid || !token || !from) throw new Error('SMS service is not configured on the server.')
  const credentials = Buffer.from(`${sid}:${token}`).toString('base64')
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) throw new Error('The SMS provider rejected the message. Check the server configuration and provider logs.')
  return response.json()
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin
  const path = new URL(req.url || '/', 'http://localhost').pathname

  if (path === '/health' && req.method === 'GET') return json(res, 200, { ok: true }, origin)
  if (path !== '/api/sos') return json(res, 404, { error: 'Not found.' }, origin)

  if (req.method === 'OPTIONS') {
    if (!allowedOrigin || origin !== allowedOrigin) return json(res, 403, { error: 'Origin is not allowed.' })
    res.writeHead(204, { 'Access-Control-Allow-Origin': allowedOrigin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '600', Vary: 'Origin' })
    return res.end()
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' }, origin)
  if (!allowedOrigin || origin !== allowedOrigin) return json(res, 403, { error: 'Origin is not allowed.' })
  if (!sameSecret(req.headers.authorization?.replace(/^Bearer\s+/i, ''), process.env.SOS_API_KEY)) return json(res, 401, { error: 'Enter the SOS access key configured by the app owner.' }, origin)
  if (!allowedRecipients.size) return json(res, 503, { error: 'No opted-in recipients are configured on the server.' }, origin)

  const clientKey = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown'
  const now = Date.now()
  const previous = limits.get(clientKey) || 0
  if (now - previous < 60_000) return json(res, 429, { error: 'Please wait one minute before sending another SOS.' }, origin)

  try {
    const payload = await parseBody(req)
    if (!Array.isArray(payload.contacts) || payload.contacts.length === 0 || payload.contacts.length > 10) return json(res, 400, { error: 'Add at least one trusted contact (up to 10).' }, origin)
    const requested = [...new Set(payload.contacts.map((contact) => typeof contact?.phone === 'string' ? contact.phone.trim() : ''))]
    if (requested.some((phone) => !/^\+[1-9]\d{7,14}$/.test(phone))) return json(res, 400, { error: 'Every trusted contact number must use international format, such as +14155552671.' }, origin)
    const recipients = requested.filter((phone) => allowedRecipients.has(phone))
    if (!recipients.length) return json(res, 403, { error: 'No saved contact matches the server allowlist. Add opted-in numbers in Render and save them as trusted contacts.' }, origin)

    const location = payload.location && Number.isFinite(payload.location.latitude) && Number.isFinite(payload.location.longitude)
      && Math.abs(payload.location.latitude) <= 90 && Math.abs(payload.location.longitude) <= 180
      ? ` Location: https://maps.google.com/?q=${payload.location.latitude},${payload.location.longitude}`
      : ''
    const sentAt = new Date().toISOString()
    const message = `KAVACH SOS: A trusted person has requested help. Time: ${sentAt}.${location} Please contact them directly. This SMS is not an emergency-service dispatch.`

    // Mark the cooldown before contacting the provider so retries cannot create duplicate messages.
    limits.set(clientKey, now)
    const outcomes = await Promise.allSettled(recipients.map((phone) => sendSms(phone, message)))
    const accepted = outcomes.filter((outcome) => outcome.status === 'fulfilled').length
    if (accepted === 0) return json(res, 502, { error: 'The SMS provider did not accept the alert. No delivery is confirmed; check provider setup before retrying.' }, origin)
    return json(res, 200, { accepted, total: recipients.length, delivery: 'provider-accepted-not-confirmed' }, origin)
  } catch (error) {
    if (error.message === 'Invalid JSON') return json(res, 400, { error: 'Invalid request.' }, origin)
    if (error.message === 'Request too large') return json(res, 413, { error: 'Request too large.' }, origin)
    console.error('SOS request failed:', error.message)
    return json(res, 502, { error: error.message || 'Could not send the SOS.' }, origin)
  }
})

server.listen(port, '0.0.0.0', () => console.log(`KAVACH SOS API listening on port ${port}`))
