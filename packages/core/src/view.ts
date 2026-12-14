/**
 * What any adapter draws, as plain strings: the band's lines, the five times
 * and the alert. An adapter for another editor reads this and lays it out
 * its own way, so the wording lives in one place.
 */

import { alertState, pauseState, type AlertPrefs, type AlertState } from './alerts.ts'
import { translator } from './i18n/index.ts'
import { formatClock, formatDuration } from './time.ts'
import type { PrayerName, Snapshot } from './types.ts'

export type ViewTime = {
  name: PrayerName
  label: string
  time: string
  isNext: boolean
}

export type View = {
  kind: AlertState['kind']
  /** `Next: Asr 15:14 · in 2h 59m` */
  headline: string
  /** `Asr 15:14 · in 2h 59m` */
  collapsed: string
  /** The heads-up or due line, when there is one. */
  alert?: string
  /** The prayer the alert is about. */
  alertPrayer?: PrayerName
  /** `Bandung`, `Istanbul` */
  city: string
  /** `offline`, `set by hand`, when they apply. */
  notes: string[]
  times: ViewTime[]
  next: {
    name: PrayerName
    label: string
    time: string
    at: number
    inMinutes: number
    duration: string
    isTomorrow: boolean
  }
}

export function buildView(
  snapshot: Snapshot,
  now: number,
  lang: string | undefined,
  prefs?: AlertPrefs,
): View {
  const tr = translator(lang)
  const { schedule, location } = snapshot
  const offset = schedule.utcOffsetMinutes
  const state = alertState(schedule, now, prefs)
  const next = state.next
  const label = tr.prayer(next.prayer.name)
  const time = formatClock(next.prayer.at, offset)
  const duration = formatDuration(next.prayer.at - now, tr.units)
  const vars = { prayer: label, time, duration }

  let alert: string | undefined
  let alertPrayer: PrayerName | undefined
  if (state.kind === 'heads-up') {
    alert = tr.t('band.headsUp', { prayer: label, minutes: state.minutesLeft })
    alertPrayer = next.prayer.name
  }
  if (state.kind === 'due') {
    alert = tr.t('band.due', {
      prayer: tr.prayer(state.prayer.name),
      time: formatClock(state.prayer.at, offset),
    })
    alertPrayer = state.prayer.name
  }

  const notes: string[] = []
  if (location.source === 'manual') notes.push(tr.t('band.manual'))
  if (snapshot.isStale) notes.push(tr.t('band.offline'))

  const view: View = {
    kind: state.kind,
    headline: tr.t('band.next', vars),
    collapsed: tr.t('band.collapsed', vars),
    city: location.city || schedule.place,
    notes,
    times: schedule.prayers.map(p => ({
      name: p.name,
      label: tr.prayer(p.name),
      time: formatClock(p.at, offset),
      isNext: !next.isTomorrow && p.name === next.prayer.name,
    })),
    next: {
      name: next.prayer.name,
      label,
      time,
      at: next.prayer.at,
      inMinutes: Math.max(0, Math.ceil((next.prayer.at - now) / 60_000)),
      duration,
      isTomorrow: next.isTomorrow,
    },
  }
  if (alert) view.alert = alert
  if (alertPrayer) view.alertPrayer = alertPrayer

  return view
}

export type PauseView = {
  prayer: PrayerName
  /** When the pause ends by itself, HH:MM. */
  until: string
  /** The reason shown when a prompt is held. */
  blocked: string
  /** The line under the green due state. */
  banner: string
}

/** The adzan pause in words, or null when prompts are not paused. */
export function buildPause(
  snapshot: Snapshot,
  now: number,
  lang: string | undefined,
  prefs: AlertPrefs | undefined,
  pauseMs: number,
): PauseView | null {
  const state = pauseState(snapshot.schedule, now, prefs, pauseMs)
  if (!state.isPaused) return null
  const tr = translator(lang)
  const vars = {
    prayer: tr.prayer(state.prayer.name),
    time: formatClock(state.until, snapshot.schedule.utcOffsetMinutes),
  }

  return {
    prayer: state.prayer.name,
    until: vars.time,
    blocked: tr.t('pause.blocked', vars),
    banner: tr.t('pause.banner', vars),
  }
}
