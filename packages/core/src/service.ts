/**
 * The one entry point hosts call: today's snapshot (location + schedule),
 * fetched at most once a day and cached through the host's Storage, so it
 * keeps working offline.
 */

import {
  bestCity,
  displayName,
  fetchToday,
  indonesiaZone,
  searchCities,
} from './providers/myquran.ts'
import { fetchAlAdhan, NotFound } from './providers/aladhan.ts'
import { detectByIp, isIndonesia, parseCityInput } from './location.ts'
import { daysBetween, localDate, shiftSchedule } from './time.ts'
import { isObject } from './json.ts'
import type { Deps, Fetcher, Location, Schedule, Snapshot } from './types.ts'

export const KEYS = {
  ipLocation: 'ipLocation',
  manual: 'manualLocation',
  schedule: 'schedule',
} as const

type CachedIp = { location: Location; day: string }
type CachedSchedule = { key: string; schedule: Schedule }

/** A stable identity for a location, so a cached schedule is only reused for the same place. */
export function locationKey(location: Location): string {
  if (location.myquranId) return `myquran:${location.myquranId}`
  if (location.latitude !== undefined && location.longitude !== undefined) {
    return `coords:${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}`
  }

  return `city:${location.city.toLowerCase()}|${location.country.toLowerCase()}`
}

/** Today's schedule for a location, from MyQuran in Indonesia and AlAdhan elsewhere. */
export async function fetchSchedule(
  fetch: Fetcher,
  location: Location,
  now: number,
): Promise<{ schedule: Schedule; location: Location }> {
  if (isIndonesia(location.countryCode ?? location.country)) {
    let id = location.myquranId
    let province = location.region
    if (!id) {
      const match = bestCity(await searchCities(fetch, location.city), location.city)
      if (match) {
        id = match.id
        province = match.province ?? province
      }
    }
    if (id) {
      const zone = indonesiaZone(location.timeZone, province)
      const schedule = await fetchToday(fetch, id, zone, now)

      return { schedule, location: { ...location, myquranId: id } }
    }
  }
  const place = location.city
  if (location.latitude !== undefined && location.longitude !== undefined) {
    const query = { latitude: location.latitude, longitude: location.longitude }

    return { schedule: await fetchAlAdhan(fetch, query, place, now), location }
  }
  const query = { city: location.city, country: location.country }

  return { schedule: await fetchAlAdhan(fetch, query, place, now), location }
}

function asCachedIp(value: unknown): CachedIp | null {
  return isObject(value) && isObject(value.location) && typeof value.day === 'string'
    ? (value as CachedIp)
    : null
}

function asCachedSchedule(value: unknown): CachedSchedule | null {
  return isObject(value) && isObject(value.schedule) && typeof value.key === 'string'
    ? (value as CachedSchedule)
    : null
}

function asLocation(value: unknown): Location | null {
  return isObject(value) && typeof value.city === 'string' ? (value as Location) : null
}

/** The manual city, if one is set. */
export async function manualLocation(deps: Deps): Promise<Location | null> {
  return asLocation(await deps.storage.get(KEYS.manual))
}

/** The location to use now: the manual city, else today's IP lookup (cached for the day). */
async function currentLocation(deps: Deps, force: boolean): Promise<Location> {
  const manual = await manualLocation(deps)
  if (manual) return manual

  const now = deps.now()
  const cached = asCachedIp(await deps.storage.get(KEYS.ipLocation))
  const today = (loc?: Location) => localDate(now, loc?.utcOffsetMinutes ?? 0)
  if (cached && !force && cached.day === today(cached.location)) {
    return cached.location
  }
  try {
    const location = await detectByIp(deps.fetch)
    await deps.storage.set(KEYS.ipLocation, { location, day: today(location) })

    return location
  } catch (error) {
    if (cached) return cached.location
    throw new Error(
      `Could not detect your city (${(error as Error).message}). Set your city by hand.`,
    )
  }
}

/**
 * Today's snapshot. Fetches only when the cache is not for today and this
 * place; on a network failure falls back to the last cached schedule, moved
 * to today and marked stale.
 */
export async function getSnapshot(
  deps: Deps,
  options: { force?: boolean } = {},
): Promise<Snapshot> {
  const now = deps.now()
  const cached = asCachedSchedule(await deps.storage.get(KEYS.schedule))
  let location: Location
  try {
    location = await currentLocation(deps, options.force === true)
  } catch (error) {
    if (cached) return staleFrom(cached, now)
    throw error
  }
  const key = locationKey(location)
  const isFresh =
    cached &&
    !options.force &&
    cached.key === key &&
    cached.schedule.date === localDate(now, cached.schedule.utcOffsetMinutes)
  if (isFresh) {
    return { location: { ...location, ...cachedIds(cached) }, schedule: cached.schedule, isStale: false }
  }
  try {
    const fetched = await fetchSchedule(deps.fetch, location, now)
    await deps.storage.set(KEYS.schedule, {
      key,
      schedule: fetched.schedule,
      location: fetched.location,
    })

    return { location: fetched.location, schedule: fetched.schedule, isStale: false }
  } catch (error) {
    if (cached) return { ...staleFrom(cached, now), location }
    throw error
  }
}

function cachedIds(cached: CachedSchedule): Partial<Location> {
  const loc = asLocation((cached as { location?: unknown }).location)

  return loc?.myquranId ? { myquranId: loc.myquranId } : {}
}

function staleFrom(cached: CachedSchedule, now: number): Snapshot {
  const today = localDate(now, cached.schedule.utcOffsetMinutes)
  const schedule = shiftSchedule(cached.schedule, daysBetween(cached.schedule.date, today))
  const location = asLocation((cached as { location?: unknown }).location) ?? {
    city: cached.schedule.place,
    country: '',
    source: 'ip' as const,
  }

  return { location, schedule, isStale: true }
}

/**
 * Sets the city by hand: `Bandung`, `Kota Bogor`, or `Istanbul, Turkey`.
 * Indonesian cities are found through MyQuran; anywhere else needs a country.
 * Nothing is saved unless the times for that city can be fetched.
 */
export async function setManualCity(deps: Deps, input: string): Promise<Snapshot> {
  const { city, country } = parseCityInput(input)
  if (!city) throw new Error('Type a city name')
  const now = deps.now()

  let location: Location | null = null
  if (!country || isIndonesia(country)) {
    const match = bestCity(await searchCities(deps.fetch, city), city)
    if (match) {
      location = {
        city: displayName(match.name),
        country: 'Indonesia',
        countryCode: 'ID',
        myquranId: match.id,
        source: 'manual',
      }
      if (match.province) location.region = match.province
    } else if (isIndonesia(country)) {
      throw new Error(`No Indonesian city matches "${city}"`)
    }
  }
  if (!location) {
    if (!country) {
      throw new Error(`"${city}" is not an Indonesian city. Add the country: "${city}, Turkey"`)
    }
    location = { city, country, source: 'manual' }
  }

  let fetched: { schedule: Schedule; location: Location }
  try {
    fetched = await fetchSchedule(deps.fetch, location, now)
  } catch (error) {
    if (error instanceof NotFound) throw new Error(`No prayer times found for "${input}"`)
    throw error
  }
  await deps.storage.set(KEYS.manual, fetched.location)
  await deps.storage.set(KEYS.schedule, {
    key: locationKey(fetched.location),
    schedule: fetched.schedule,
    location: fetched.location,
  })

  return { location: fetched.location, schedule: fetched.schedule, isStale: false }
}

/** Goes back to the IP lookup. */
export async function clearManualCity(deps: Deps): Promise<Snapshot> {
  await deps.storage.set(KEYS.manual, null)

  return getSnapshot(deps)
}
