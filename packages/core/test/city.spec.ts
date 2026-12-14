import { describe, expect, test } from 'vitest'

import {
  detectByIp,
  isIndonesia,
  parseCityInput,
  parseIpLookup,
} from '../src/location.ts'
import {
  bestCity,
  displayName,
  fetchToday,
  indonesiaZone,
  provinceZone,
  searchCities,
} from '../src/providers/myquran.ts'
import { aladhanPath, fetchAlAdhan } from '../src/providers/aladhan.ts'
import { setManualCity } from '../src/service.ts'
import { formatClock } from '../src/time.ts'
import { deps, fixture, memoryStorage, mockFetch, wib } from './helpers.ts'

const NOW = wib('2026-12-14', '12:15')

describe('MyQuran city search', () => {
  test('reads the matches and their ids', async () => {
    const fetch = mockFetch([{ match: '/kabkota/cari/', body: fixture('myquran-search-bandung.json') }])
    const cities = await searchCities(fetch, 'bandung')
    expect(fetch.calls).toEqual(['https://api.myquran.com/v3/sholat/kabkota/cari/bandung'])
    expect(cities.map(c => c.name)).toEqual(['KAB. BANDUNG', 'KAB. BANDUNG BARAT', 'KOTA BANDUNG'])
  })

  test('the keyword is URL-encoded', async () => {
    const fetch = mockFetch([{ match: '/kabkota/cari/', body: fixture('myquran-search-empty.json') }])
    await searchCities(fetch, 'kota bogor')
    expect(fetch.calls[0]).toContain('/cari/kota%20bogor')
  })

  test('no match is an empty list, as is a 404', async () => {
    expect(
      await searchCities(mockFetch([{ match: 'cari', body: fixture('myquran-search-empty.json') }]), 'atlantis'),
    ).toEqual([])
    expect(await searchCities(mockFetch([{ match: 'cari', status: 404 }]), 'atlantis')).toEqual([])
  })

  test('the best match prefers the KOTA of the exact name', async () => {
    const fetch = mockFetch([{ match: 'cari', body: fixture('myquran-search-bandung.json') }])
    const cities = await searchCities(fetch, 'bandung')
    expect(bestCity(cities, 'Bandung')?.name).toBe('KOTA BANDUNG')
    expect(bestCity(cities, 'Kab. Bandung')?.name).toBe('KAB. BANDUNG')
    expect(bestCity(cities, 'Bandung Barat')?.name).toBe('KAB. BANDUNG BARAT')
    expect(bestCity([], 'Bandung')).toBeNull()
  })

  test('display names', () => {
    expect(displayName('KOTA BANDUNG')).toBe('Bandung')
    expect(displayName('KAB. BOGOR')).toBe('Kab. Bogor')
    expect(displayName('KOTA JAKARTA')).toBe('Jakarta')
  })
})

describe("MyQuran today's times", () => {
  test('reads the five times in the asked zone', async () => {
    const fetch = mockFetch([{ match: '/jadwal/', body: fixture('myquran-jadwal-bandung.json') }])
    const s = await fetchToday(fetch, '9f8e7d6c5b4a39281706f5e4d3c2b1a0', 'Asia/Jakarta', NOW)
    expect(fetch.calls[0]).toBe(
      'https://api.myquran.com/v3/sholat/jadwal/9f8e7d6c5b4a39281706f5e4d3c2b1a0/today?tz=Asia%2FJakarta',
    )
    expect(s.date).toBe('2026-12-14')
    expect(s.place).toBe('Bandung')
    expect(s.prayers.map(p => [p.name, formatClock(p.at, 420)])).toEqual([
      ['fajr', '04:01'],
      ['dhuhr', '11:50'],
      ['asr', '15:14'],
      ['maghrib', '18:03'],
      ['isha', '19:18'],
    ])
  })

  test('zones: from the IP lookup, else from the province', () => {
    expect(indonesiaZone('Asia/Makassar', undefined)).toBe('Asia/Makassar')
    expect(indonesiaZone('Asia/Pontianak', undefined)).toBe('Asia/Jakarta')
    expect(indonesiaZone(undefined, 'BALI')).toBe('Asia/Makassar')
    expect(provinceZone('PAPUA BARAT')).toBe('Asia/Jayapura')
    expect(provinceZone('SULAWESI SELATAN')).toBe('Asia/Makassar')
    expect(provinceZone('JAWA BARAT')).toBe('Asia/Jakarta')
    expect(provinceZone(undefined)).toBe('Asia/Jakarta')
  })
})

describe('AlAdhan', () => {
  test('asks with coordinates, the Kemenag method and ISO times', () => {
    expect(aladhanPath({ latitude: 41.0082, longitude: 28.9784 }, NOW)).toBe(
      `/timings/${Math.floor(NOW / 1000)}?latitude=41.0082&longitude=28.9784&method=20&iso8601=true`,
    )
    expect(aladhanPath({ city: 'Istanbul', country: 'Turkey' }, NOW)).toContain(
      'timingsByCity/',
    )
  })

  test('reads the times with their offset', async () => {
    const fetch = mockFetch([{ match: 'api.aladhan.com', body: fixture('aladhan-istanbul.json') }])
    const s = await fetchAlAdhan(fetch, { latitude: 41, longitude: 29 }, 'Istanbul', NOW)
    expect(s.utcOffsetMinutes).toBe(180)
    expect(s.date).toBe('2026-12-14')
    expect(s.prayers.map(p => formatClock(p.at, 180))).toEqual(['06:41', '13:05', '15:23', '17:42', '19:03'])
  })

  test('falls back to the islamic.network host', async () => {
    const fetch = mockFetch([
      { match: 'api.aladhan.com', error: 'down' },
      { match: 'aladhan.api.islamic.network', body: fixture('aladhan-istanbul.json') },
    ])
    const s = await fetchAlAdhan(fetch, { latitude: 41, longitude: 29 }, 'Istanbul', NOW)
    expect(s.prayers).toHaveLength(5)
    expect(fetch.calls).toHaveLength(2)
  })
})

describe('IP lookup', () => {
  test('ipwho.is', () => {
    const loc = parseIpLookup(fixture('ipwhois-jakarta.json'))
    expect(loc).toMatchObject({
      city: 'Jakarta',
      country: 'Indonesia',
      countryCode: 'ID',
      timeZone: 'Asia/Jakarta',
      utcOffsetMinutes: 420,
      source: 'ip',
    })
  })

  test('ipapi.co', () => {
    const loc = parseIpLookup(fixture('ipapi-istanbul.json'))
    expect(loc).toMatchObject({ city: 'Istanbul', country: 'Turkey', countryCode: 'TR', utcOffsetMinutes: 180 })
  })

  test('falls back to the second service', async () => {
    const fetch = mockFetch([
      { match: 'ipwho.is', body: '{"success":false,"message":"rate limited"}' },
      { match: 'ipapi.co', body: fixture('ipapi-istanbul.json') },
    ])
    expect((await detectByIp(fetch)).city).toBe('Istanbul')
  })

  test('both down is an error', async () => {
    await expect(detectByIp(mockFetch([]))).rejects.toThrow()
  })
})

describe('setting the city by hand', () => {
  test('input forms', () => {
    expect(parseCityInput('Bandung')).toEqual({ city: 'Bandung' })
    expect(parseCityInput(' Istanbul ,  Turkey ')).toEqual({ city: 'Istanbul', country: 'Turkey' })
    expect(isIndonesia('ID')).toBe(true)
    expect(isIndonesia('Indonesia')).toBe(true)
    expect(isIndonesia('Turkey')).toBe(false)
  })

  test('an Indonesian city goes to MyQuran and is saved', async () => {
    const fetch = mockFetch([
      { match: '/kabkota/cari/Bandung', body: fixture('myquran-search-bandung.json') },
      { match: '/jadwal/9f8e7d6c5b4a39281706f5e4d3c2b1a0/', body: fixture('myquran-jadwal-bandung.json') },
    ])
    const storage = memoryStorage()
    const snap = await setManualCity(deps(fetch, storage, NOW), 'Bandung')
    expect(snap.location).toMatchObject({
      city: 'Bandung',
      country: 'Indonesia',
      myquranId: '9f8e7d6c5b4a39281706f5e4d3c2b1a0',
      source: 'manual',
    })
    expect(snap.schedule.provider).toBe('myquran')
    expect(storage.data.manualLocation).toMatchObject({ city: 'Bandung' })
  })

  test('a city abroad with a country goes to AlAdhan', async () => {
    const fetch = mockFetch([
      { match: 'cari', body: fixture('myquran-search-empty.json') },
      { match: 'timingsByCity', body: fixture('aladhan-istanbul.json') },
    ])
    const snap = await setManualCity(deps(fetch, memoryStorage(), NOW), 'Istanbul, Turkey')
    expect(snap.schedule.provider).toBe('aladhan')
    expect(fetch.calls.some(u => u.includes('city=Istanbul&country=Turkey&method=20'))).toBe(true)
    // A country other than Indonesia skips the MyQuran search.
    expect(fetch.calls.some(u => u.includes('myquran'))).toBe(false)
  })

  test('a city abroad without a country asks for one, and saves nothing', async () => {
    const fetch = mockFetch([{ match: 'cari', body: fixture('myquran-search-empty.json') }])
    const storage = memoryStorage()
    await expect(setManualCity(deps(fetch, storage, NOW), 'Istanbul')).rejects.toThrow(/Add the country/)
    expect(storage.data.manualLocation).toBeUndefined()
  })

  test('an unknown place is reported, and saves nothing', async () => {
    const fetch = mockFetch([{ match: 'timingsByCity', status: 400, body: '{"code":400,"data":"Unable to locate"}' }])
    const storage = memoryStorage()
    await expect(setManualCity(deps(fetch, storage, NOW), 'Nowhere, Narnia')).rejects.toThrow(/No prayer times/)
    expect(storage.data.manualLocation).toBeUndefined()
  })
})
