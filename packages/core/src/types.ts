/**
 * Shared types of the core. Everything here is plain JSON-safe data, so a
 * snapshot can be cached to disk, kept in an editor's state, or printed.
 */

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

export const PRAYERS: readonly PrayerName[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
]

export type Prayer = {
  name: PrayerName
  /** The moment of the prayer, epoch milliseconds. */
  at: number
}

export type Location = {
  city: string
  region?: string
  country: string
  /** ISO 3166-1 alpha-2, when known. */
  countryCode?: string
  latitude?: number
  longitude?: number
  /** IANA zone, when known (from the IP lookup). */
  timeZone?: string
  /** Offset from UTC in minutes, when known. */
  utcOffsetMinutes?: number
  /** MyQuran kab/kota id, for Indonesian cities. */
  myquranId?: string
  source: 'ip' | 'manual'
}

export type Provider = 'myquran' | 'aladhan'

export type Schedule = {
  /** The local date the times are for, YYYY-MM-DD. */
  date: string
  /** The location's offset from UTC on that date, in minutes. */
  utcOffsetMinutes: number
  /** The five prayers, in order. */
  prayers: Prayer[]
  provider: Provider
  /** The place name as the provider reports it. */
  place: string
}

export type Snapshot = {
  location: Location
  schedule: Schedule
  /** True when the network failed and the times come from an older cache. */
  isStale: boolean
}

export type FetchResult = { status: number; text: string }

/** GET a URL. Each host (Node, an editor) passes its own. */
export type Fetcher = (url: string) => Promise<FetchResult>

/** A small key/value store of JSON values. Each host passes its own. */
export type Storage = {
  get: (key: string) => Promise<unknown>
  set: (key: string, value: unknown) => Promise<void>
}

export type Deps = {
  fetch: Fetcher
  storage: Storage
  /** Epoch milliseconds. */
  now: () => number
}
