import { describe, expect, test } from 'vitest'

import { alertState, dismiss, NO_ALERTS, pauseState, skipPause, snooze } from '../src/alerts.ts'
import { MINUTE } from '../src/time.ts'
import { jakartaSchedule, wib } from './helpers.ts'

const s = jakartaSchedule()
const at = (hhmm: string) => wib('2026-12-14', hhmm)
const asr = s.prayers[2]!

describe('alert states', () => {
  test('normal well before a prayer, once the last one was done', () => {
    const prefs = dismiss(NO_ALERTS, s, s.prayers[1]!)
    expect(alertState(s, at('12:15'), prefs).kind).toBe('normal')
  })

  test('heads-up from 10 minutes before', () => {
    const prefs = dismiss(NO_ALERTS, s, s.prayers[1]!)
    expect(alertState(s, at('15:03'), prefs).kind).toBe('normal')
    const state = alertState(s, at('15:04'), prefs)
    expect(state.kind).toBe('heads-up')
    expect(state.kind === 'heads-up' && state.minutesLeft).toBe(10)
    const late = alertState(s, at('15:13') + 30_000, prefs)
    expect(late.kind === 'heads-up' && late.minutesLeft).toBe(1)
  })

  test('due at the time', () => {
    const state = alertState(s, at('15:14'))
    expect(state.kind).toBe('due')
    expect(state.kind === 'due' && state.prayer.name).toBe('asr')
  })

  test('"Done praying" ends the due state for that prayer only', () => {
    const prefs = dismiss(NO_ALERTS, s, asr)
    expect(alertState(s, at('15:20'), prefs).kind).toBe('normal')
    expect(alertState(s, at('18:07'), prefs).kind).toBe('due')
  })

  test('"Remind in 10 min" hides it for 10 minutes, then it comes back', () => {
    const prefs = snooze(NO_ALERTS, at('15:15'))
    expect(alertState(s, at('15:20'), prefs).kind).toBe('normal')
    expect(alertState(s, at('15:25'), prefs).kind).toBe('due')
  })

  test("an undone prayer gives way to the next one's heads-up", () => {
    // Maghrib to Isha is under an hour here, so the heads-up cuts the due state short.
    const short = { ...s, prayers: s.prayers.map(p => (p.name === 'isha' ? { ...p, at: at('18:50') } : p)) }
    expect(alertState(short, at('18:39')).kind).toBe('due')
    expect(alertState(short, at('18:40')).kind).toBe('heads-up')
  })

  test('the due state ends by itself an hour after the time', () => {
    expect(alertState(s, at('16:13')).kind).toBe('due')
    expect(alertState(s, at('16:14')).kind).toBe('normal')
    expect(alertState(s, at('20:30')).kind).toBe('normal')
  })

  test("after Isha the next heads-up is tomorrow's Fajr", () => {
    const beforeFajr = alertState(s, wib('2026-12-15', '03:56'))
    expect(beforeFajr.kind).toBe('heads-up')
  })

  test('dismissed marks from older days are dropped', () => {
    const old = { dismissed: ['2026-12-13:isha', '2026-12-14:fajr'] }
    expect(dismiss(old, s, asr).dismissed).toEqual(['2026-12-14:fajr', '2026-12-14:asr'])
    expect(dismiss(dismiss(old, s, asr), s, asr).dismissed).toHaveLength(2)
  })

  test('snoozing sets the time 10 minutes on', () => {
    expect(snooze(NO_ALERTS, 1000).snoozedUntil).toBe(1000 + 10 * MINUTE)
  })
})

describe('the adzan pause', () => {
  test('paused from the prayer time for 15 minutes', () => {
    expect(pauseState(s, at('15:13')).isPaused).toBe(false)
    const p = pauseState(s, at('15:14'))
    expect(p.isPaused && p.prayer.name).toBe('asr')
    expect(p.isPaused && p.until).toBe(at('15:29'))
    expect(pauseState(s, at('15:28')).isPaused).toBe(true)
    expect(pauseState(s, at('15:29')).isPaused).toBe(false)
  })

  test('the length can be set', () => {
    expect(pauseState(s, at('15:40'), NO_ALERTS, 30 * MINUTE).isPaused).toBe(true)
    expect(pauseState(s, at('15:15'), NO_ALERTS, 0).isPaused).toBe(false)
  })

  test('"Done praying" lifts it', () => {
    expect(pauseState(s, at('15:20'), dismiss(NO_ALERTS, s, asr)).isPaused).toBe(false)
  })

  test('"Remind in 10 min" lifts it for 10 minutes', () => {
    const prefs = snooze(NO_ALERTS, at('15:15'))
    expect(pauseState(s, at('15:20'), prefs).isPaused).toBe(false)
    expect(pauseState(s, at('15:25'), prefs).isPaused).toBe(true)
  })

  test('skip lifts it for this prayer only, and keeps the reminder', () => {
    const prefs = skipPause(NO_ALERTS, s, asr)
    expect(pauseState(s, at('15:20'), prefs).isPaused).toBe(false)
    expect(alertState(s, at('15:20'), prefs).kind).toBe('due')
    expect(pauseState(s, at('18:08'), prefs).isPaused).toBe(true)
  })

  test('nothing is paused before Fajr', () => {
    expect(pauseState(s, at('03:00')).isPaused).toBe(false)
  })
})
