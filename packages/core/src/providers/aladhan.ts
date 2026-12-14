/**
 * AlAdhan prayer times API (https://aladhan.com/prayer-times-api, part of
 * islamic.network). Free, no key. Used outside Indonesia, with method 20:
 * Kementerian Agama Republik Indonesia (KEMENAG).
 *
 *   GET /v1/timings/{unix}?latitude=&longitude=&method=20&iso8601=true
 *   GET /v1/timingsByCity/{unix}?city=&country=&method=20&iso8601=true
 *
 * A UNIX timestamp as the date lets AlAdhan pick the day in the location's own
 * zone. `iso8601=true` writes each time with its UTC offset, so the times are
 * absolute without a time-zone database.
 */

import { cleanText, isObject, parseJson, safeStr, str } from '../json.ts'
import { isoOffsetMinutes } from '../time.ts'
import type { Fetcher, Prayer, PrayerName, Schedule } from '../types.ts'

export const ALADHAN_HOSTS = [
  'https://api.aladhan.com/v1',
  'https://aladhan.api.islamic.network/v1',
] as const

/** Kementerian Agama Republik Indonesia. */
export const KEMENAG_METHOD = 20

const KEYS: Record<PrayerName, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
}

export type AlAdhanQuery =
  | { latitude: number; longitude: number }
  | { city: string; country: string }

export function aladhanPath(query: AlAdhanQuery, now: number): string {
  const unix = Math.floor(now / 1000)
  const params = new URLSearchParams()
  let endpoint: string
  if ('latitude' in query) {
    endpoint = 'timings'
    params.set('latitude', String(query.latitude))
    params.set('longitude', String(query.longitude))
  } else {
    endpoint = 'timingsByCity'
    params.set('city', query.city)
    params.set('country', query.country)
  }
  params.set('method', String(KEMENAG_METHOD))
  params.set('iso8601', 'true')

  return `/${endpoint}/${unix}?${params.toString()}`
}

export function parseAlAdhan(text: string, place: string): Schedule {
  const body = parseJson(text, 'AlAdhan')
  if (!isObject(body) || !isObject(body.data) || !isObject(body.data.timings)) {
    const message = isObject(body) ? safeStr(body.data) ?? safeStr(body.status) : undefined
    throw new Error(`AlAdhan answered without prayer times${message ? `: ${message}` : ''}`)
  }
  const timings = body.data.timings
  const prayers: Prayer[] = (Object.keys(KEYS) as PrayerName[]).map(name => {
    const iso = str(timings[KEYS[name]])
    const at = iso ? Date.parse(iso.replace(/\s*\(.*\)$/, '')) : NaN
    if (!iso || Number.isNaN(at)) {
      throw new Error(`AlAdhan answered a bad ${KEYS[name]} time`)
    }

    return { name, at }
  })
  const fajrIso = str(timings.Fajr) ?? ''

  return {
    date: fajrIso.slice(0, 10),
    utcOffsetMinutes: isoOffsetMinutes(fajrIso),
    prayers,
    provider: 'aladhan',
    place: cleanText(place),
  }
}

/** Today's schedule for coordinates or a city, trying each AlAdhan host in turn. */
export async function fetchAlAdhan(
  fetch: Fetcher,
  query: AlAdhanQuery,
  place: string,
  now: number,
): Promise<Schedule> {
  const path = aladhanPath(query, now)
  let lastError: unknown
  for (const host of ALADHAN_HOSTS) {
    try {
      const res = await fetch(host + path)
      if (res.status === 400 || res.status === 404) {
        throw new NotFound(`AlAdhan could not find ${place}`)
      }
      if (res.status < 200 || res.status >= 300) {
        throw new Error(`AlAdhan answered HTTP ${res.status}`)
      }

      return parseAlAdhan(res.text, place)
    } catch (error) {
      if (error instanceof NotFound) throw error
      lastError = error
    }
  }

  throw lastError instanceof Error ? lastError : new Error('AlAdhan is unreachable')
}

export class NotFound extends Error {}
