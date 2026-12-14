import { describe, expect, test } from 'vitest'

import {
  currentPrayer,
  daysBetween,
  formatClock,
  formatDuration,
  HOUR,
  isoOffsetMinutes,
  localDate,
  MINUTE,
  nextPrayer,
  parseLocalTime,
  parseOffset,
  shiftSchedule,
} from '../src/time.ts'
import { jakartaSchedule, wib } from './helpers.ts'

describe('local dates and clocks', () => {
  test('a wall-clock time round-trips through its offset', () => {
    const at = parseLocalTime('2026-12-14', '15:14', 420)
    expect(new Date(at).toISOString()).toBe('2026-12-14T08:14:00.000Z')
    expect(formatClock(at, 420)).toBe('15:14')
    expect(formatClock(at, 180)).toBe('11:14')
  })

  test('the local date follows the offset across midnight UTC', () => {
    const at = Date.parse('2026-12-14T20:30:00Z')
    expect(localDate(at, 0)).toBe('2026-12-14')
    expect(localDate(at, 420)).toBe('2026-12-15')
    expect(localDate(at, -300)).toBe('2026-12-14')
  })

  test('negative and half-hour offsets', () => {
    expect(formatClock(parseLocalTime('2026-12-14', '05:45', -210), -210)).toBe('05:45')
    expect(formatClock(parseLocalTime('2026-12-14', '05:45', 330), 330)).toBe('05:45')
  })

  test('offsets from ISO times and from text', () => {
    expect(isoOffsetMinutes('2026-12-14T06:41:00+03:00')).toBe(180)
    expect(isoOffsetMinutes('2026-12-14T06:41:00-05:30')).toBe(-330)
    expect(isoOffsetMinutes('2026-12-14T06:41:00Z')).toBe(0)
    expect(parseOffset('+0700')).toBe(420)
    expect(parseOffset('-03:00')).toBe(-180)
    expect(parseOffset('nope')).toBeUndefined()
  })

  test('days between dates', () => {
    expect(daysBetween('2026-12-14', '2026-12-15')).toBe(1)
    expect(daysBetween('2026-12-31', '2027-01-02')).toBe(2)
  })
})

describe('durations', () => {
  test('hours and minutes', () => {
    expect(formatDuration(2 * HOUR + 59 * MINUTE)).toBe('2h 59m')
    expect(formatDuration(45 * MINUTE)).toBe('45m')
    expect(formatDuration(HOUR)).toBe('1h')
  })

  test('rounds up, so it never says 0m before the time', () => {
    expect(formatDuration(2 * HOUR + 58 * MINUTE + 30_000)).toBe('2h 59m')
    expect(formatDuration(1_000)).toBe('1m')
    expect(formatDuration(0)).toBe('0m')
    expect(formatDuration(-5_000)).toBe('0m')
  })

  test('localized units', () => {
    expect(formatDuration(2 * HOUR + 5 * MINUTE, { hours: 'j', minutes: 'm' })).toBe('2j 5m')
  })
})

describe('next and current prayer', () => {
  const s = jakartaSchedule()

  test('the example: at 12:15 the next is Asr in 2h 59m', () => {
    const now = wib('2026-12-14', '12:15')
    const next = nextPrayer(s, now)
    expect(next.prayer.name).toBe('asr')
    expect(next.isTomorrow).toBe(false)
    expect(formatDuration(next.prayer.at - now)).toBe('2h 59m')
    expect(currentPrayer(s, now)?.name).toBe('dhuhr')
  })

  test('before Fajr there is no current prayer', () => {
    const now = wib('2026-12-14', '03:00')
    expect(currentPrayer(s, now)).toBeNull()
    expect(nextPrayer(s, now).prayer.name).toBe('fajr')
  })

  test('at the exact minute the prayer is current, not next', () => {
    const now = wib('2026-12-14', '15:14')
    expect(currentPrayer(s, now)?.name).toBe('asr')
    expect(nextPrayer(s, now).prayer.name).toBe('maghrib')
  })

  test("after Isha the next is tomorrow's Fajr", () => {
    const now = wib('2026-12-14', '22:00')
    const next = nextPrayer(s, now)
    expect(next.prayer.name).toBe('fajr')
    expect(next.isTomorrow).toBe(true)
    expect(formatClock(next.prayer.at, 420)).toBe('04:05')
    expect(formatDuration(next.prayer.at - now)).toBe('6h 5m')
  })
})

test('shifting a schedule by days keeps the clock times', () => {
  const moved = shiftSchedule(jakartaSchedule(), 2)
  expect(moved.date).toBe('2026-12-16')
  expect(moved.prayers.map(p => formatClock(p.at, 420))).toEqual([
    '04:05',
    '11:52',
    '15:14',
    '18:07',
    '19:22',
  ])
})
