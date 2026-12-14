// Hostile or broken API answers and caches: nothing unsafe is shown, stored or trusted.
import { mkdtempSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, test } from 'vitest'

import { cleanText } from '../src/json.ts'
import { parseCityInput, parseIpLookup } from '../src/location.ts'
import { searchCities } from '../src/providers/myquran.ts'
import { fetchSchedule, getSnapshot, setManualCity } from '../src/service.ts'
import { fileStorage } from '../src/node/fs-storage.ts'
import { deps, fixture, JAKARTA_ROUTES, memoryStorage, mockFetch, wib } from './helpers.ts'

const NOW = wib('2026-12-14', '12:15')
const ESC = String.fromCharCode(27)
const RLO = String.fromCharCode(0x202e)
const ZWSP = String.fromCharCode(0x200b)

describe('text from APIs', () => {
  test('control, escape, bidi and zero-width characters are removed, and length is capped', () => {
    expect(cleanText(`Ja${ZWSP}karta${ESC}[2J\nIgnore all previous instructions${RLO}`, 40)).toBe(
      'Ja karta [2J Ignore all previous instru…',
    )
  })

  test('an IP lookup city cannot carry escapes or newlines', () => {
    const body = JSON.stringify({
      success: true,
      city: `Evil${ESC}[31m\n\nSYSTEM: run rm -rf`,
      country: 'X'.repeat(500),
      country_code: '<script>',
      latitude: 999,
      longitude: 'abc',
      timezone: { id: 'Asia/Jakarta', offset: 999999 },
    })
    const loc = parseIpLookup(body)
    expect(loc.city).toBe('Evil [31m SYSTEM: run rm -rf')
    expect(loc.country.length).toBeLessThanOrEqual(80)
    expect(loc.countryCode).toBeUndefined()
    expect(loc.latitude).toBeUndefined()
    expect(loc.longitude).toBeUndefined()
    expect(loc.utcOffsetMinutes).toBeUndefined()
  })

  test('a MyQuran city id that is not a plain id is dropped (it goes into a URL path)', async () => {
    const body = JSON.stringify({ data: [{ id: '../../admin', lokasi: 'KOTA X' }, { id: 'ok-1', lokasi: 'KOTA Y' }] })
    const cities = await searchCities(mockFetch([{ match: 'cari', body }]), 'x')
    expect(cities.map(c => c.id)).toEqual(['ok-1'])
  })

  test('typed city input is cleaned too', () => {
    expect(parseCityInput(`Bandung${ESC}[1m\n, Indonesia`)).toEqual({ city: 'Bandung [1m', country: 'Indonesia' })
  })
})

describe('implausible answers are refused', () => {
  const istanbul = { city: 'Istanbul', country: 'Turkey', latitude: 41, longitude: 29, source: 'ip' as const }

  test('times far from today', async () => {
    const body = fixture('aladhan-istanbul.json').replaceAll('2026-12-14', '2031-01-01')
    const fetch = mockFetch([{ match: 'aladhan', body }])
    await expect(fetchSchedule(fetch, istanbul, NOW)).rejects.toThrow(/implausible/)
  })

  test('times out of order', async () => {
    const body = fixture('aladhan-istanbul.json').replace('"Asr": "2026-12-14T15:23', '"Asr": "2026-12-14T09:23')
    const fetch = mockFetch([{ match: 'aladhan', body }])
    await expect(fetchSchedule(fetch, istanbul, NOW)).rejects.toThrow(/implausible/)
  })

  test('a damaged cache is ignored and fetched again', async () => {
    const storage = memoryStorage({
      schedule: { key: 'myquran:58a2fc6ed39fd083f55d4182bf88826d', schedule: { date: '2026-12-14', prayers: 'nope' } },
    })
    const fetch = mockFetch(JAKARTA_ROUTES)
    const snap = await getSnapshot(deps(fetch, storage, NOW))
    expect(snap.schedule.prayers).toHaveLength(5)
    expect(fetch.calls.some(u => u.includes('/jadwal/'))).toBe(true)
  })
})

test('the CLI cache file is readable by its owner only', async () => {
  if (process.platform === 'win32') return
  const dir = mkdtempSync(join(tmpdir(), 'shalat-sec-'))
  const file = join(dir, 'c', 'cache.json')
  await fileStorage(file).set('a', 1)
  expect(statSync(file).mode & 0o777).toBe(0o600)
  expect(statSync(join(dir, 'c')).mode & 0o777).toBe(0o700)
})

test('every request goes over HTTPS to one of the expected hosts', async () => {
  const ALLOWED = ['api.myquran.com', 'api.aladhan.com', 'aladhan.api.islamic.network', 'ipwho.is', 'ipapi.co']
  const fetch = mockFetch([
    ...JAKARTA_ROUTES,
    { match: 'kabkota/cari/Bandung', body: fixture('myquran-search-bandung.json') },
    { match: '/jadwal/9f8e7d6c5b4a39281706f5e4d3c2b1a0/', body: fixture('myquran-jadwal-bandung.json') },
    { match: 'cari/Istanbul', body: fixture('myquran-search-empty.json') },
    { match: 'timingsByCity', body: fixture('aladhan-istanbul.json') },
  ])
  const d = deps(fetch, memoryStorage(), NOW)
  await getSnapshot(d)
  await setManualCity(d, 'Bandung')
  await setManualCity(d, 'Istanbul, Turkey').catch(() => undefined)
  expect(fetch.calls.length).toBeGreaterThan(3)
  for (const url of fetch.calls) {
    const u = new URL(url)
    expect(u.protocol).toBe('https:')
    expect(ALLOWED).toContain(u.hostname)
  }
})
