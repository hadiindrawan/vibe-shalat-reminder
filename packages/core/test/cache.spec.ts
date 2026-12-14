import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, test } from 'vitest'

import { clearManualCity, getSnapshot, setManualCity } from '../src/service.ts'
import { formatClock } from '../src/time.ts'
import { fileStorage } from '../src/node/fs-storage.ts'
import { deps, fixture, JAKARTA_ROUTES, memoryStorage, mockFetch, wib } from './helpers.ts'

const NOON = wib('2026-12-14', '12:15')

describe('daily cache', () => {
  test('the first call fetches location and times; later calls that day fetch nothing', async () => {
    const fetch = mockFetch(JAKARTA_ROUTES)
    const d = deps(fetch, memoryStorage(), NOON)
    const first = await getSnapshot(d)
    expect(first.location.city).toBe('Jakarta')
    expect(first.schedule.provider).toBe('myquran')
    expect(first.isStale).toBe(false)
    expect(fetch.calls).toHaveLength(3)

    d.set(wib('2026-12-14', '23:50'))
    const again = await getSnapshot(d)
    expect(again.schedule).toEqual(first.schedule)
    expect(fetch.calls).toHaveLength(3)
  })

  test('a new day (in the location’s zone) fetches again', async () => {
    const fetch = mockFetch(JAKARTA_ROUTES)
    const d = deps(fetch, memoryStorage(), NOON)
    await getSnapshot(d)
    d.set(wib('2026-12-15', '00:10'))
    await getSnapshot(d)
    // IP lookup and times again; the MyQuran id is remembered, so no new search.
    expect(fetch.calls.filter(u => u.includes('ipwho.is'))).toHaveLength(2)
    expect(fetch.calls.filter(u => u.includes('/jadwal/'))).toHaveLength(2)
  })

  test('force fetches again the same day', async () => {
    const fetch = mockFetch(JAKARTA_ROUTES)
    const d = deps(fetch, memoryStorage(), NOON)
    await getSnapshot(d)
    await getSnapshot(d, { force: true })
    expect(fetch.calls.filter(u => u.includes('/jadwal/'))).toHaveLength(2)
  })

  test('offline: yesterday’s cache is moved to today and marked stale', async () => {
    const storage = memoryStorage()
    await getSnapshot(deps(mockFetch(JAKARTA_ROUTES), storage, NOON))

    const offline = mockFetch([])
    const snap = await getSnapshot(deps(offline, storage, wib('2026-12-15', '09:00')))
    expect(snap.isStale).toBe(true)
    expect(snap.schedule.date).toBe('2026-12-15')
    expect(formatClock(snap.schedule.prayers[2]!.at, 420)).toBe('15:14')
    expect(snap.location.city).toBe('Jakarta')
    expect(offline.calls.length).toBeGreaterThan(0)
  })

  test('offline with no cache at all is an error that says what to do', async () => {
    await expect(getSnapshot(deps(mockFetch([]), memoryStorage(), NOON))).rejects.toThrow(/by hand/)
  })

  test('a manual city overrides IP detection until cleared', async () => {
    const fetch = mockFetch([
      ...JAKARTA_ROUTES,
      { match: '/kabkota/cari/Bandung', body: fixture('myquran-search-bandung.json') },
      { match: '/jadwal/9f8e7d6c5b4a39281706f5e4d3c2b1a0/', body: fixture('myquran-jadwal-bandung.json') },
    ])
    const d = deps(fetch, memoryStorage(), NOON)
    await setManualCity(d, 'Bandung')
    const manual = await getSnapshot(d)
    expect(manual.location.city).toBe('Bandung')
    expect(fetch.calls.some(u => u.includes('ipwho.is'))).toBe(false)

    const cleared = await clearManualCity(d)
    expect(cleared.location.city).toBe('Jakarta')
    expect(cleared.location.source).toBe('ip')
  })

  test('the cached schedule is not reused for another place', async () => {
    const fetch = mockFetch([
      ...JAKARTA_ROUTES,
      { match: '/kabkota/cari/Bandung', body: fixture('myquran-search-bandung.json') },
      { match: '/jadwal/9f8e7d6c5b4a39281706f5e4d3c2b1a0/', body: fixture('myquran-jadwal-bandung.json') },
    ])
    const d = deps(fetch, memoryStorage(), NOON)
    await getSnapshot(d)
    await setManualCity(d, 'Bandung')
    expect((await getSnapshot(d)).schedule.place).toBe('Bandung')
  })
})

test('the file storage round-trips JSON on disk', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'shalat-'))
  const file = join(dir, 'nested', 'cache.json')
  const storage = fileStorage(file)
  expect(await storage.get('missing')).toBeUndefined()
  await storage.set('a', { b: [1, 2] })
  await storage.set('c', 'd')
  expect(await fileStorage(file).get('a')).toEqual({ b: [1, 2] })
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ a: { b: [1, 2] }, c: 'd' })
})
