/**
 * The band, run by Claude Code's own test host: `claude plugin test .`
 * The network, store and clock are mocked; nothing leaves the machine.
 */

import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

// 12:15 in Jakarta (UTC+7) on 14 Dec 2026.
const wib = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)

  return Date.UTC(2026, 11, 14, (h ?? 0) - 7, m ?? 0)
}

const IP = JSON.stringify({
  success: true,
  city: 'Jakarta',
  region: 'Jakarta',
  country: 'Indonesia',
  country_code: 'ID',
  latitude: -6.2,
  longitude: 106.8,
  timezone: { id: 'Asia/Jakarta', offset: 25200 },
})
const SEARCH_JAKARTA = JSON.stringify({ status: true, data: [{ id: 'jkt', lokasi: 'KOTA JAKARTA' }] })
const SEARCH_BANDUNG = JSON.stringify({ status: true, data: [{ id: 'bdg', lokasi: 'KOTA BANDUNG' }] })
const day = (place: string, t: string[]) =>
  JSON.stringify({
    status: true,
    data: {
      kabko: place,
      prov: 'JAWA BARAT',
      jadwal: {
        '2026-12-14': { subuh: t[0], dzuhur: t[1], ashar: t[2], maghrib: t[3], isya: t[4] },
      },
    },
  })
const JAKARTA = day('KOTA JAKARTA', ['04:05', '11:52', '15:14', '18:07', '19:22'])
const BANDUNG = day('KOTA BANDUNG', ['04:01', '11:50', '15:10', '18:03', '19:18'])

function world(on: On, options: { offline?: boolean; at?: string; survey?: boolean } = {}) {
  const clock = mock.clock(on, { now: wib(options.at ?? '12:15') })
  mock.store(on)
  const calls: string[] = []
  on('http.fetch', (_, e) => {
    calls.push(e.url)
    if (options.offline) throw new Error('offline')
    const body = e.url.includes('ipwho.is')
      ? IP
      : e.url.includes('/cari/Bandung')
        ? SEARCH_BANDUNG
        : e.url.includes('/cari/')
          ? SEARCH_JAKARTA
          : e.url.includes('/jadwal/bdg/')
            ? BANDUNG
            : e.url.includes('/jadwal/jkt/')
              ? JAKARTA
              : null
    if (body === null) return { value: { status: 404, ok: false, headers: {}, text: '' } }

    return { value: { status: 200, ok: true, headers: {}, text: body } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.notify', () => ({ value: { isSent: false, reason: 'disabled' } }))
  on('ui.toast', () => ({ value: undefined }))
  if (options.survey) {
    // The engine's own drawing, under the plugin.
    on('ui.render', ($, e) => {
      const { Text } = $.ui.resolve(e)

      return <Text>engine</Text>
    })
  }

  return { clock, calls }
}

const BAND = {
  plugin: 'vibe-shalat-reminder',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 12,
    bodyColumns: 90,
    scroll: { offset: 0, bodyRows: 11 },
    view: {},
  },
} as const

async function start($: Engine, clock: { advance: (ms: number) => Promise<void> }) {
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(1)
}

test('due, done, then the next prayer with today’s five', async ($, on) => {
  const { clock, calls } = world(on)
  await start($, clock)
  const ui = await $.ui.mount(BAND)

  // Dhuhr (11:52) has come and is not marked done yet.
  expect((await ui.find({ type: 'Text', text: /It's time for/ }))?.text).toBe("It's time for Dhuhr 11:52")
  await ui.press({ key: 'done' })

  expect((await ui.find({ type: 'Text', text: /^Next/ }))?.text).toBe('Next: Asr 15:14 · in 2h 59m')
  expect((await ui.find({ type: 'Text', text: /Jakarta/ }))?.text).toBe('Jakarta')
  expect((await ui.find({ type: 'Text', text: /^Asr/ }))?.text).toBe('Asr 15:14')
  expect(await ui.find({ key: 'collapse' })).toBeDefined()
  expect(await ui.find({ key: 'change-city' })).toBeDefined()
  expect(calls.some(u => u.includes('api.myquran.com/v3/sholat/jadwal/jkt/today?tz=Asia%2FJakarta'))).toBe(true)
  await ui.unmount()
})

test('collapse to one line and back', async ($, on) => {
  // 11:30: Fajr's hour is over, Dhuhr is 22 minutes away.
  const { clock } = world(on, { at: '11:30' })
  await start($, clock)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'collapse' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('Dhuhr 11:52 · in 22m')
  await ui.press({ key: 'expand' })
  expect((await ui.find({ type: 'Text', text: /^Next/ }))?.text).toBe('Next: Dhuhr 11:52 · in 22m')
  await ui.unmount()
})

test('a heads-up 10 minutes before, then the green due state and a snooze', async ($, on) => {
  const { clock } = world(on, { at: '11:40' })
  await start($, clock)
  const ui = await $.ui.mount(BAND)

  await clock.set(wib('11:42'))
  await clock.advance(30_000)
  expect((await ui.find({ type: 'Text', text: /wrap up/ }))?.text).toBe(
    'Dhuhr in 10 min, a good point to wrap up',
  )

  await clock.set(wib('11:52'))
  await clock.advance(30_000)
  expect((await ui.find({ type: 'Text', text: /It's time/ }))?.text).toBe("It's time for Dhuhr 11:52")
  await ui.press({ key: 'remind' })
  expect(await ui.find({ type: 'Text', text: /It's time/ })).toBeUndefined()

  await clock.advance(10 * 60_000)
  expect(await ui.find({ type: 'Text', text: /It's time/ })).toBeDefined()
  await ui.unmount()
})

test('change city by hand, in Indonesian', { options: { language: 'id' } }, async ($, on) => {
  const { clock } = world(on, { at: '12:00' })
  await start($, clock)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'done' })
  await ui.press({ key: 'change-city' })
  await ui.input({ key: 'city', text: 'Bandung' })

  expect((await ui.find({ type: 'Text', text: /^Berikutnya/ }))?.text).toBe(
    'Berikutnya: Ashar 15:10 · 3j 10m lagi',
  )
  expect((await ui.find({ type: 'Text', text: /Bandung/ }))?.text).toBe('Bandung · diatur manual')
  await ui.unmount()
})

test('offline with nothing cached: a clear message and a way out', async ($, on) => {
  const { clock } = world(on, { offline: true })
  await start($, clock)
  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Text' }))?.text).toMatch(/^Prayer times unavailable/)
  expect(await ui.find({ key: 'retry' })).toBeDefined()
  expect(await ui.find({ key: 'city' })).toBeDefined()
  await ui.unmount()
})

test('gives way to a survey', async ($, on) => {
  const { clock } = world(on, { survey: true })
  await start($, clock)
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true } })
  expect(await ui.find({ type: 'Text', text: /Next|time/ })).toBeUndefined()
  await ui.unmount()
})
