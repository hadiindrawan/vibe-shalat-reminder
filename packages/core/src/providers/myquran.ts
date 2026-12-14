/**
 * MyQuran API v3 (https://api.myquran.com): Kemenag RI prayer times for every
 * kabupaten/kota in Indonesia. Free, no key.
 *
 *   GET /v3/sholat/kabkota/cari/{keyword}          → matching cities and their ids
 *   GET /v3/sholat/jadwal/{id}/today?tz={zone}     → today's times in that zone
 *
 * The parsers below look for the fields by name rather than by exact path, so
 * a small change in how the answer is nested does not break them.
 */

import { isObject, parseJson, safeStr, str, type Json } from '../json.ts'
import { localDate, parseLocalTime } from '../time.ts'
import type { Fetcher, Prayer, Schedule } from '../types.ts'

export const MYQURAN_BASE = 'https://api.myquran.com/v3/sholat'

/** Indonesia's three zones. None observes daylight saving. */
export const INDONESIA_ZONES = {
  'Asia/Jakarta': 7 * 60,
  'Asia/Pontianak': 7 * 60,
  'Asia/Makassar': 8 * 60,
  'Asia/Jayapura': 9 * 60,
} as const

export type IndonesiaZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura'

const WITA = [
  'bali',
  'nusa tenggara barat',
  'ntb',
  'nusa tenggara timur',
  'ntt',
  'kalimantan selatan',
  'kalimantan timur',
  'kalimantan utara',
  'sulawesi',
  'gorontalo',
]
const WIT = ['maluku', 'papua']

/** The zone for an Indonesian province, WIB when unknown. */
export function provinceZone(province: string | undefined): IndonesiaZone {
  const p = (province ?? '').toLowerCase()
  if (WIT.some(w => p.includes(w))) return 'Asia/Jayapura'
  if (WITA.some(w => p.includes(w))) return 'Asia/Makassar'

  return 'Asia/Jakarta'
}

/** The zone to ask MyQuran for: a known Indonesian zone, else from the province. */
export function indonesiaZone(
  timeZone: string | undefined,
  province: string | undefined,
): IndonesiaZone {
  if (timeZone === 'Asia/Makassar' || timeZone === 'Asia/Jayapura') return timeZone
  if (timeZone === 'Asia/Jakarta' || timeZone === 'Asia/Pontianak') return 'Asia/Jakarta'

  return provinceZone(province)
}

export type MyQuranCity = { id: string; name: string; province?: string }

async function getJson(fetch: Fetcher, url: string): Promise<unknown> {
  const res = await fetch(url)
  if (res.status === 404) return null
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`MyQuran answered HTTP ${res.status}`)
  }

  return parseJson(res.text, 'MyQuran')
}

function cityFrom(item: unknown): MyQuranCity | null {
  if (!isObject(item)) return null
  const id = safeStr(item.id, 64)
  const name = safeStr(item.lokasi) ?? safeStr(item.kabko) ?? safeStr(item.nama) ?? safeStr(item.name)
  if (!id || !/^[\w-]+$/.test(id) || !name) return null
  const province = safeStr(item.prov) ?? safeStr(item.provinsi) ?? safeStr(item.daerah)

  return province ? { id, name, province } : { id, name }
}

/** Cities whose name matches `keyword`. */
export async function searchCities(
  fetch: Fetcher,
  keyword: string,
): Promise<MyQuranCity[]> {
  const q = keyword.trim()
  if (!q) return []
  const body = await getJson(fetch, `${MYQURAN_BASE}/kabkota/cari/${encodeURIComponent(q)}`)
  if (!isObject(body)) return []
  const data = body.data
  const list = Array.isArray(data) ? data : isObject(data) ? [data] : []

  return list.map(cityFrom).filter((c): c is MyQuranCity => c !== null)
}

const PREFIX = /^(kota|kab\.?|kabupaten|adm\.?|kota adm\.?)\s+/i

/** A city name without its KOTA / KAB. prefix, lowercase. */
export function bareName(name: string): string {
  return name.toLowerCase().replace(PREFIX, '').replace(PREFIX, '').trim()
}

/**
 * The best of the matches for what the person or the IP lookup called the
 * city: an exact name (a KOTA before a KAB. of the same name), then one that
 * starts with it, then the first.
 */
export function bestCity(
  cities: readonly MyQuranCity[],
  keyword: string,
): MyQuranCity | null {
  const full = (s: string) =>
    s.toLowerCase().replace(/^kabupaten\s+/, 'kab ').replace(/\./g, '').replace(/\s+/g, ' ').trim()
  const want = bareName(keyword)
  const exact = cities.filter(c => bareName(c.name) === want)
  const isKota = (c: MyQuranCity) => /^kota/i.test(c.name)
  const pick =
    cities.find(c => full(c.name) === full(keyword)) ??
    exact.find(isKota) ??
    exact[0] ??
    cities.find(c => bareName(c.name).startsWith(want)) ??
    cities[0]

  return pick ?? null
}

/** `KOTA BANDUNG` → `Bandung`, `KAB. BOGOR` → `Kab. Bogor`. */
export function displayName(name: string): string {
  const title = name
    .toLowerCase()
    .replace(/\b([a-z])/g, (_, c: string) => c.toUpperCase())

  return title.replace(/^Kota\s+/, '').replace(/^Kab\.?\s+/, 'Kab. ')
}

const KEYS = {
  fajr: 'subuh',
  dhuhr: 'dzuhur',
  asr: 'ashar',
  maghrib: 'maghrib',
  isha: 'isya',
} as const

const hasTimes = (o: Json) =>
  Object.values(KEYS).every(k => typeof o[k] === 'string')

/** Finds the object holding subuh..isya, preferring the one for `date`. */
function findDay(node: unknown, date: string, depth = 0): Json | null {
  if (depth > 5) return null
  if (isObject(node)) {
    if (hasTimes(node)) return node
    if (isObject(node[date]) && hasTimes(node[date] as Json)) {
      return node[date] as Json
    }
    for (const value of Object.values(node)) {
      const found = findDay(value, date, depth + 1)
      if (found) return found
    }
  }
  if (Array.isArray(node)) {
    const today = node.find(
      d => isObject(d) && (str(d.date) === date || str(d.tanggal)?.includes(date)),
    )
    if (today && isObject(today) && hasTimes(today)) return today
    for (const value of node) {
      const found = findDay(value, date, depth + 1)
      if (found) return found
    }
  }

  return null
}

function findPlace(node: unknown): string | undefined {
  if (!isObject(node)) return undefined
  const data = isObject(node.data) ? node.data : node

  return safeStr(data.kabko) ?? safeStr(data.lokasi) ?? safeStr(data.nama)
}

/** Today's schedule for a MyQuran city id. */
export async function fetchToday(
  fetch: Fetcher,
  id: string,
  zone: IndonesiaZone,
  now: number,
): Promise<Schedule> {
  const offset = INDONESIA_ZONES[zone]
  const today = localDate(now, offset)
  const url = `${MYQURAN_BASE}/jadwal/${encodeURIComponent(id)}/today?tz=${encodeURIComponent(zone)}`
  const body = await getJson(fetch, url)
  if (body === null) {
    throw new Error(`MyQuran has no city with id ${id}`)
  }
  const day = findDay(isObject(body) ? body.data ?? body : body, today)
  if (!day) {
    throw new Error('MyQuran answered without prayer times')
  }
  const dayDate = /^\d{4}-\d{2}-\d{2}$/.test(str(day.date) ?? '')
    ? (str(day.date) as string)
    : today
  const prayers: Prayer[] = (Object.keys(KEYS) as (keyof typeof KEYS)[]).map(name => ({
    name,
    at: parseLocalTime(dayDate, str(day[KEYS[name]]) ?? '', offset),
  }))

  return {
    date: dayDate,
    utcOffsetMinutes: offset,
    prayers,
    provider: 'myquran',
    place: displayName(findPlace(body) ?? ''),
  }
}
