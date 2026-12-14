import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Deps, Fetcher, Schedule, Storage } from '../src/types.ts'
import { parseLocalTime } from '../src/time.ts'

export const fixture = (name: string) =>
  readFileSync(join(import.meta.dirname, 'fixtures', name), 'utf8')

export type Route = { match: string | RegExp; status?: number; body?: string; error?: string }

/** A Fetcher that answers by URL and records every call. Unmatched URLs fail like a dead network. */
export function mockFetch(routes: Route[]): Fetcher & { calls: string[] } {
  const calls: string[] = []
  const fetch = (async (url: string) => {
    calls.push(url)
    const route = routes.find(r =>
      typeof r.match === 'string' ? url.includes(r.match) : r.match.test(url),
    )
    if (!route || route.error) {
      throw new Error(route?.error ?? `offline (${url})`)
    }

    return { status: route.status ?? 200, text: route.body ?? '' }
  }) as Fetcher & { calls: string[] }
  fetch.calls = calls

  return fetch
}

export function memoryStorage(initial: Record<string, unknown> = {}): Storage & {
  data: Record<string, unknown>
} {
  const data: Record<string, unknown> = structuredClone(initial)

  return {
    data,
    get: async key => structuredClone(data[key]),
    set: async (key, value) => {
      data[key] = structuredClone(value)
    },
  }
}

/** Epoch ms of a wall-clock time in Jakarta (UTC+7). */
export const wib = (date: string, hhmm: string) => parseLocalTime(date, hhmm, 7 * 60)

export function deps(fetch: Fetcher, storage: Storage, at: number): Deps & { set: (t: number) => void } {
  let now = at

  return { fetch, storage, now: () => now, set: t => (now = t) }
}

/** Jakarta, 14 Dec 2026, from the fixture times. */
export function jakartaSchedule(date = '2026-12-14'): Schedule {
  const t = (hhmm: string) => wib(date, hhmm)

  return {
    date,
    utcOffsetMinutes: 420,
    provider: 'myquran',
    place: 'Jakarta',
    prayers: [
      { name: 'fajr', at: t('04:05') },
      { name: 'dhuhr', at: t('11:52') },
      { name: 'asr', at: t('15:14') },
      { name: 'maghrib', at: t('18:07') },
      { name: 'isha', at: t('19:22') },
    ],
  }
}

export const JAKARTA_ROUTES: Route[] = [
  { match: 'ipwho.is', body: fixture('ipwhois-jakarta.json') },
  { match: '/kabkota/cari/Jakarta', body: fixture('myquran-search-jakarta.json') },
  { match: '/jadwal/58a2fc6ed39fd083f55d4182bf88826d/', body: fixture('myquran-jadwal-jakarta.json') },
]
