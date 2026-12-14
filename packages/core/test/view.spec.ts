import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, test } from 'vitest'

import { dismiss, NO_ALERTS } from '../src/alerts.ts'
import { flattenKeys, LANGUAGES, translator } from '../src/i18n/index.ts'
import { buildPause, buildView } from '../src/view.ts'
import { main } from '../src/node/cli.ts'
import type { Snapshot } from '../src/types.ts'
import { deps, jakartaSchedule, JAKARTA_ROUTES, memoryStorage, mockFetch, wib } from './helpers.ts'

const snapshot: Snapshot = {
  location: { city: 'Jakarta', country: 'Indonesia', source: 'ip' },
  schedule: jakartaSchedule(),
  isStale: false,
}
const at = (hhmm: string) => wib('2026-12-14', hhmm)
const doneDhuhr = dismiss(NO_ALERTS, snapshot.schedule, snapshot.schedule.prayers[1]!)

describe('the band text', () => {
  test('English, normal state', () => {
    const v = buildView(snapshot, at('12:15'), 'en', doneDhuhr)
    expect(v.kind).toBe('normal')
    expect(v.headline).toBe('Next: Asr 15:14 · in 2h 59m')
    expect(v.collapsed).toBe('Asr 15:14 · in 2h 59m')
    expect(v.city).toBe('Jakarta')
    expect(v.times.map(t => `${t.label} ${t.time}${t.isNext ? '*' : ''}`)).toEqual([
      'Fajr 04:05',
      'Dhuhr 11:52',
      'Asr 15:14*',
      'Maghrib 18:07',
      'Isha 19:22',
    ])
  })

  test('Indonesian labels', () => {
    const v = buildView(snapshot, at('12:15'), 'id', doneDhuhr)
    expect(v.headline).toBe('Berikutnya: Ashar 15:14 · 2j 59m lagi')
    expect(v.times.map(t => t.label)).toEqual(['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'])
  })

  test('heads-up and due lines', () => {
    expect(buildView(snapshot, at('15:04'), 'en', doneDhuhr).alert).toBe(
      'Asr in 10 min, a good point to wrap up',
    )
    const due = buildView(snapshot, at('15:14'), 'en')
    expect(due.kind).toBe('due')
    expect(due.alert).toBe("It's time for Asr 15:14")
    expect(due.alertPrayer).toBe('asr')
  })

  test('notes for a manual city and stale times', () => {
    const v = buildView(
      { ...snapshot, isStale: true, location: { ...snapshot.location, source: 'manual' } },
      at('12:15'),
      'en',
    )
    expect(v.notes).toEqual(['set by hand', 'offline'])
  })

  test('after Isha no time in the row is marked next', () => {
    const v = buildView(snapshot, at('22:00'), 'en', dismiss(NO_ALERTS, snapshot.schedule, snapshot.schedule.prayers[4]!))
    expect(v.next.isTomorrow).toBe(true)
    expect(v.times.some(t => t.isNext)).toBe(false)
  })
})

describe('languages', () => {
  const dir = join(import.meta.dirname, '..', 'i18n')
  const files = readdirSync(dir).filter(f => f.endsWith('.json'))
  const en = flattenKeys(JSON.parse(readFileSync(join(dir, 'en.json'), 'utf8'))).sort()

  test('every language file is bundled', () => {
    expect([...LANGUAGES].sort()).toEqual(files.map(f => f.slice(0, -5)).sort())
  })

  test.each(files)('%s has exactly the English keys', file => {
    const keys = flattenKeys(JSON.parse(readFileSync(join(dir, file), 'utf8'))).sort()
    expect(keys).toEqual(en)
  })

  test.each(files)('%s holds no control or invisible characters', file => {
    const text = readFileSync(join(dir, file), 'utf8')
    const bad = [...text].filter(ch => {
      const c = ch.codePointAt(0) as number
      const isAllowedWhitespace = ch === '\n' || ch === ' ' || ch === '\r'
      return (c < 0x20 && !isAllowedWhitespace) || (c >= 0x7f && c <= 0x9f) || (c >= 0x200b && c <= 0x200f) || (c >= 0x202a && c <= 0x202e) || (c >= 0x2060 && c <= 0x2069) || c === 0xfeff
    })
    expect(bad).toEqual([])
  })

  test('an unknown language falls back to English', () => {
    expect(translator('xx').prayer('asr')).toBe('Asr')
    expect(translator('xx').lang).toBe('en')
  })
})

describe('the CLI', () => {
  const run = async (argv: string[]) => {
    const out: string[] = []
    const err: string[] = []
    const d = deps(mockFetch(JAKARTA_ROUTES), memoryStorage(), at('12:15'))
    const code = await main(argv, d, { out: l => out.push(l), err: l => err.push(l) }, {})

    return { code, out: out.join('\n'), err: err.join('\n') }
  }

  test('shalat next', async () => {
    // Dhuhr was at 11:52 and is not marked done in the CLI, so it is still due.
    const r = await run(['next'])
    expect(r.code).toBe(0)
    expect(r.out).toBe("It's time for Dhuhr 11:52")
  })

  test('shalat next --json', async () => {
    const r = await run(['next', '--json'])
    const json = JSON.parse(r.out)
    expect(json.next).toMatchObject({ name: 'asr', label: 'Asr', time: '15:14', inMinutes: 179, duration: '2h 59m' })
    expect(json.city).toBe('Jakarta')
    expect(json.provider).toBe('myquran')
  })

  test('shalat today --lang id', async () => {
    const r = await run(['today', '--lang', 'id'])
    expect(r.out.split('\n')[3]).toBe('› Ashar    15:14')
  })

  test('unknown command', async () => {
    expect((await run(['bogus'])).code).toBe(2)
  })
})

describe('the pause text', () => {
  test('English and Indonesian', () => {
    const en = buildPause(snapshot, at('15:16'), 'en', NO_ALERTS, 15 * 60_000)
    expect(en?.blocked).toBe('Paused for Asr until 15:29. Press Done praying to continue, or type /shalat skip.')
    expect(en?.banner).toBe('Prompts paused until 15:29 · your message will be kept')
    const id = buildPause(snapshot, at('15:16'), 'id', NO_ALERTS, 15 * 60_000)
    expect(id?.blocked).toMatch(/^Dijeda untuk Ashar sampai 15:29/)
    expect(buildPause(snapshot, at('15:30'), 'en', NO_ALERTS, 15 * 60_000)).toBeNull()
  })
})
