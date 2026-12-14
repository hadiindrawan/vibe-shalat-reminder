/**
 * Where the person is: an IP lookup (free, no key) or a city they typed.
 */

import { cleanText, isObject, num, parseJson, safeStr } from './json.ts'
import { MAX_OFFSET_MINUTES, parseOffset } from './time.ts'
import type { Fetcher, Location } from './types.ts'

/** ipwho.is first, ipapi.co as the fallback. Both are free and need no key. */
export const IP_SERVICES = ['https://ipwho.is/', 'https://ipapi.co/json/'] as const

/** Reads either service's answer into a Location. */
export function parseIpLookup(text: string): Location {
  const body = parseJson(text, 'The IP lookup')
  if (!isObject(body)) throw new Error('The IP lookup answered nothing usable')
  if (body.success === false || body.error === true) {
    throw new Error(`The IP lookup failed: ${safeStr(body.message) ?? safeStr(body.reason) ?? 'unknown'}`)
  }
  const city = safeStr(body.city)
  const country = safeStr(body.country) ?? safeStr(body.country_name)
  if (!city || !country) throw new Error('The IP lookup did not name a city')

  // ipwho.is: timezone { id, offset (seconds) }; ipapi.co: timezone, utc_offset "+0700".
  const tz = body.timezone
  const timeZone = isObject(tz) ? safeStr(tz.id, 40) : safeStr(tz, 40)
  const offsetSeconds = isObject(tz) ? num(tz.offset) : undefined
  const utcOffsetMinutes =
    offsetSeconds !== undefined
      ? Math.round(offsetSeconds / 60)
      : parseOffset(safeStr(body.utc_offset, 10) ?? '')

  const location: Location = { city, country, source: 'ip' }
  const region = safeStr(body.region)
  const code = safeStr(body.country_code, 3)
  const countryCode = code && /^[A-Za-z]{2,3}$/.test(code) ? code : undefined
  const lat = num(body.latitude)
  const lon = num(body.longitude)
  const latitude = lat !== undefined && Math.abs(lat) <= 90 ? lat : undefined
  const longitude = lon !== undefined && Math.abs(lon) <= 180 ? lon : undefined
  if (region) location.region = region
  if (countryCode) location.countryCode = countryCode.toUpperCase()
  if (latitude !== undefined) location.latitude = latitude
  if (longitude !== undefined) location.longitude = longitude
  if (timeZone) location.timeZone = timeZone
  if (utcOffsetMinutes !== undefined && Math.abs(utcOffsetMinutes) <= MAX_OFFSET_MINUTES) {
    location.utcOffsetMinutes = utcOffsetMinutes
  }

  return location
}

/** Detects the city from the public IP, trying each service in turn. */
export async function detectByIp(fetch: Fetcher): Promise<Location> {
  let lastError: unknown
  for (const url of IP_SERVICES) {
    try {
      const res = await fetch(url)
      if (res.status < 200 || res.status >= 300) {
        throw new Error(`The IP lookup answered HTTP ${res.status}`)
      }

      return parseIpLookup(res.text)
    } catch (error) {
      lastError = error
    }
  }

  throw lastError instanceof Error ? lastError : new Error('The IP lookup is unreachable')
}

export type CityInput = { city: string; country?: string }

/** `Bandung` → { city }; `Istanbul, Turkey` → { city, country }. */
export function parseCityInput(input: string): CityInput {
  const parts = cleanText(input, 100)
    .split(',')
    .map(p => p.trim())
    .filter(Boolean)
  const city = parts[0] ?? ''
  const country = parts.length > 1 ? parts[parts.length - 1] : undefined

  return country ? { city, country } : { city }
}

/** True for Indonesia, by name or ISO code. */
export function isIndonesia(country: string | undefined): boolean {
  const c = (country ?? '').trim().toLowerCase()

  return c === 'id' || c === 'idn' || c === 'indonesia'
}
