/**
 * Time math. Every prayer is kept as an absolute instant plus the location's
 * UTC offset, so nothing here depends on the runtime's time-zone database.
 */

import type { Prayer, Schedule } from './types.ts'

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

/** UTC offsets in use run from -12:00 to +14:00. */
export const MAX_OFFSET_MINUTES = 14 * 60

const pad = (n: number) => String(n).padStart(2, '0')

/** The calendar date at `at` in a zone `offsetMinutes` from UTC: YYYY-MM-DD. */
export function localDate(at: number, offsetMinutes: number): string {
  const d = new Date(at + offsetMinutes * MINUTE)

  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** The wall-clock time at `at` in a zone `offsetMinutes` from UTC: HH:MM. */
export function formatClock(at: number, offsetMinutes: number): string {
  const d = new Date(at + offsetMinutes * MINUTE)

  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

/** The instant of `HH:MM` on `date` (YYYY-MM-DD) in a zone `offsetMinutes` from UTC. */
export function parseLocalTime(
  date: string,
  hhmm: string,
  offsetMinutes: number,
): number {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const tm = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim())
  if (!dm || !tm) {
    throw new Error(`Bad date or time: ${date} ${hhmm}`)
  }
  const utc = Date.UTC(
    Number(dm[1]),
    Number(dm[2]) - 1,
    Number(dm[3]),
    Number(tm[1]),
    Number(tm[2]),
  )

  return utc - offsetMinutes * MINUTE
}

/** The UTC offset in minutes written at the end of an ISO 8601 time, such as `+07:00`. */
export function isoOffsetMinutes(iso: string): number {
  const m = /([+-])(\d{2}):?(\d{2})(?:\s|$|\()/.exec(iso.trim() + ' ')
  if (!m) {
    if (/Z(\s|$)/.test(iso.trim() + ' ')) return 0
    throw new Error(`No UTC offset in ${iso}`)
  }
  const sign = m[1] === '-' ? -1 : 1

  return sign * (Number(m[2]) * 60 + Number(m[3]))
}

/** Parses `+0700`, `+07:00` or `-05:30` to minutes. */
export function parseOffset(text: string): number | undefined {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(text.trim())
  if (!m) return undefined
  const sign = m[1] === '-' ? -1 : 1

  return sign * (Number(m[2]) * 60 + Number(m[3]))
}

export type NextPrayer = {
  prayer: Prayer
  /** True when today's five are past and this is tomorrow's Fajr (estimated). */
  isTomorrow: boolean
}

/** The first prayer after `now`; after Isha, tomorrow's Fajr estimated as today's plus a day. */
export function nextPrayer(schedule: Schedule, now: number): NextPrayer {
  const upcoming = schedule.prayers.find(p => p.at > now)
  if (upcoming) {
    return { prayer: upcoming, isTomorrow: false }
  }
  const fajr = schedule.prayers[0]
  if (!fajr) {
    throw new Error('Schedule has no prayers')
  }

  return { prayer: { name: fajr.name, at: fajr.at + DAY }, isTomorrow: true }
}

/** The latest prayer whose time has come, or null before Fajr. */
export function currentPrayer(schedule: Schedule, now: number): Prayer | null {
  let current: Prayer | null = null
  for (const p of schedule.prayers) {
    if (p.at <= now) current = p
  }

  return current
}

export type DurationUnits = { hours: string; minutes: string }

/**
 * `2h 59m`, `45m`, `1h`. Minutes round up, so the countdown never says `0m`
 * before the time has come.
 */
export function formatDuration(
  ms: number,
  units: DurationUnits = { hours: 'h', minutes: 'm' },
): string {
  const total = Math.max(0, Math.ceil(ms / MINUTE))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m}${units.minutes}`
  if (m === 0) return `${h}${units.hours}`

  return `${h}${units.hours} ${m}${units.minutes}`
}

/** Whole days from date `a` to date `b` (both YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY)
}

/**
 * The same schedule moved by whole days: the offline fallback. Prayer times
 * drift by a minute or so a day, so a day-old cache stays close.
 */
export function shiftSchedule(schedule: Schedule, days: number): Schedule {
  if (days === 0) return schedule
  const prayers = schedule.prayers.map(p => ({ ...p, at: p.at + days * DAY }))
  const date = localDate(prayers[0]?.at ?? 0, schedule.utcOffsetMinutes)

  return { ...schedule, date, prayers }
}

/**
 * Throws unless a fetched schedule is plausible: five finite times in order,
 * within two days of `now`, and an offset that exists. Guards against a broken
 * or hostile API answer.
 */
export function assertPlausible(schedule: Schedule, now: number): void {
  const ats = schedule.prayers.map(p => p.at)
  const isOrdered = ats.every((at, i) => i === 0 || at > (ats[i - 1] as number))
  const isNear = ats.every(at => Number.isFinite(at) && Math.abs(at - now) < 2 * DAY)
  const isOffset = Math.abs(schedule.utcOffsetMinutes) <= MAX_OFFSET_MINUTES
  if (ats.length !== 5 || !isOrdered || !isNear || !isOffset) {
    throw new Error(`${schedule.provider} answered implausible prayer times`)
  }
}
