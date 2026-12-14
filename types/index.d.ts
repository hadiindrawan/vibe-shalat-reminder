// The band's session state ($.state), read while drawing.
//
// A contract must be self-contained, so the core's data types are written out
// here. They mirror packages/core/src/types.ts and alerts.ts; hooks/register.tsx
// assigns core values into these, so `npm run typecheck` fails if they drift.

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

export type Prayer = { name: PrayerName; at: number }

export type Location = {
  city: string
  region?: string
  country: string
  countryCode?: string
  latitude?: number
  longitude?: number
  timeZone?: string
  utcOffsetMinutes?: number
  myquranId?: string
  source: 'ip' | 'manual'
}

export type Schedule = {
  date: string
  utcOffsetMinutes: number
  prayers: Prayer[]
  provider: 'myquran' | 'aladhan'
  place: string
}

export type Snapshot = { location: Location; schedule: Schedule; isStale: boolean }

export type AlertPrefs = { dismissed: string[]; snoozedUntil?: number; unpaused?: string }

export type BandUi = {
  /** Our own one-line mode (Claude Code's [-] hides the band entirely). */
  isCollapsed: boolean
  /** The "Change city" field is open. */
  isEditing: boolean
  /** A lookup is running. */
  isBusy: boolean
  /** A line under the city field: progress or an error. */
  message: string | null
}

export type BandData = {
  snapshot: Snapshot | null
  /** Why there is no snapshot, when loading failed. */
  error: string | null
}

declare module 'claude-code' {
  interface PluginState {
    'vibe-shalat-reminder': {
      data: Shaped<BandData>
      now: number
      ui: Shaped<BandUi>
      alerts: Shaped<AlertPrefs>
    }
  }
}
