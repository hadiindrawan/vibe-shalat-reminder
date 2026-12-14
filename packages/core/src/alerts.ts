/**
 * The band's three states:
 *
 *   normal    the next prayer and a countdown
 *   heads-up  10 minutes or less before a prayer: time to wrap up
 *   due       the time has come; stays for up to an hour, until "Done
 *             praying" or the next prayer's heads-up, and hides for 10
 *             minutes with "Remind in 10 min"
 */

import { currentPrayer, MINUTE, nextPrayer, type NextPrayer } from './time.ts'
import type { Prayer, Schedule } from './types.ts'

export const HEADS_UP_MS = 10 * MINUTE
export const SNOOZE_MS = 10 * MINUTE
/** How long the due state stays up when nobody presses anything. */
export const DUE_WINDOW_MS = 60 * MINUTE

export type AlertPrefs = {
  /** Prayers marked done, as `YYYY-MM-DD:name`. */
  dismissed: string[]
  /** Epoch ms until which the due state (and the adzan pause) is hidden. */
  snoozedUntil?: number
  /** The prayer whose adzan pause was lifted early (`/shalat skip`), as `YYYY-MM-DD:name`. */
  unpaused?: string
}

export const NO_ALERTS: AlertPrefs = { dismissed: [] }

export type AlertState =
  | { kind: 'normal'; next: NextPrayer }
  | { kind: 'heads-up'; next: NextPrayer; minutesLeft: number }
  | { kind: 'due'; prayer: Prayer; next: NextPrayer }

export const prayerKey = (schedule: Schedule, prayer: Prayer) =>
  `${schedule.date}:${prayer.name}`

export function alertState(
  schedule: Schedule,
  now: number,
  prefs: AlertPrefs = NO_ALERTS,
): AlertState {
  const next = nextPrayer(schedule, now)
  const current = currentPrayer(schedule, now)
  const untilNext = next.prayer.at - now

  if (current) {
    const isDismissed = prefs.dismissed.includes(prayerKey(schedule, current))
    const isSnoozed = (prefs.snoozedUntil ?? 0) > now
    const isBeforeNextHeadsUp = untilNext > HEADS_UP_MS
    const isRecent = now - current.at < DUE_WINDOW_MS
    if (!isDismissed && !isSnoozed && isBeforeNextHeadsUp && isRecent) {
      return { kind: 'due', prayer: current, next }
    }
  }
  if (untilNext <= HEADS_UP_MS) {
    return { kind: 'heads-up', next, minutesLeft: Math.max(1, Math.ceil(untilNext / MINUTE)) }
  }

  return { kind: 'normal', next }
}

/** "Done praying": marks the prayer done, keeping only today's marks. */
export function dismiss(prefs: AlertPrefs, schedule: Schedule, prayer: Prayer): AlertPrefs {
  const key = prayerKey(schedule, prayer)
  const today = prefs.dismissed.filter(k => k.startsWith(`${schedule.date}:`))

  return { dismissed: today.includes(key) ? today : [...today, key] }
}

/** "Remind in 10 min". */
export function snooze(prefs: AlertPrefs, now: number): AlertPrefs {
  return { ...prefs, snoozedUntil: now + SNOOZE_MS }
}

/** How long prompts stay paused after the adzan, unless "Done praying" comes first. */
export const DEFAULT_PAUSE_MS = 15 * MINUTE

export type PauseState =
  | { isPaused: false }
  | { isPaused: true; prayer: Prayer; until: number }

/**
 * Whether the person's prompts are paused for the adzan: from the prayer time
 * for `pauseMs`, unless the prayer is marked done, the reminder is snoozed, or
 * the pause was lifted with `skipPause`.
 */
export function pauseState(
  schedule: Schedule,
  now: number,
  prefs: AlertPrefs = NO_ALERTS,
  pauseMs: number = DEFAULT_PAUSE_MS,
): PauseState {
  const current = currentPrayer(schedule, now)
  if (!current || pauseMs <= 0) return { isPaused: false }
  const key = prayerKey(schedule, current)
  const until = current.at + pauseMs
  const isLifted =
    now >= until ||
    prefs.dismissed.includes(key) ||
    prefs.unpaused === key ||
    (prefs.snoozedUntil ?? 0) > now
  if (isLifted) return { isPaused: false }

  return { isPaused: true, prayer: current, until }
}

/** `/shalat skip`: lifts this prayer's pause, keeping its reminder. */
export function skipPause(prefs: AlertPrefs, schedule: Schedule, prayer: Prayer): AlertPrefs {
  return { ...prefs, unpaused: prayerKey(schedule, prayer) }
}
