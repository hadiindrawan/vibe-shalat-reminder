/**
 * The Claude Code adapter: a band above the prompt. It only reads from the
 * core (packages/core) and draws; prayer times, location, cache, alerts and
 * labels all live there.
 */

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import {
  alertState,
  buildPause,
  buildView,
  cleanText,
  clearManualCity,
  dismiss,
  getSnapshot,
  localDate,
  NO_ALERTS,
  pauseState,
  setManualCity,
  skipPause,
  snooze,
  translator,
  type Deps,
  type PauseView,
  type Snapshot as CoreSnapshot,
} from '../packages/core/src/index.ts'
import type { AlertPrefs, BandData, BandUi, Snapshot } from '../types'

const PLUGIN = 'vibe-shalat-reminder'
const TICK_MS = 30_000
const RETRY_MS = 5 * 60_000

const IDLE_UI: BandUi = { isCollapsed: false, isEditing: false, isBusy: false, message: null }

const data = atom({ plugin: 'vibe-shalat-reminder', key: 'data' } as const, { snapshot: null, error: null } as BandData, {
  shape: 'data-1',
})
const now = atom({ plugin: 'vibe-shalat-reminder', key: 'now' } as const, 0)
const ui = atom({ plugin: 'vibe-shalat-reminder', key: 'ui' } as const, IDLE_UI, { shape: 'ui-1' })
const alerts = atom({ plugin: 'vibe-shalat-reminder', key: 'alerts' } as const, NO_ALERTS as AlertPrefs, {
  shape: 'alerts-1',
})

// Kept across sessions in $.store, beside the core's own cache keys.
const STORE = {
  collapsed: 'band.isCollapsed',
  alerts: 'band.alerts',
  lastAlert: 'band.lastAlert',
  /** A prompt held during the adzan pause, given back when it ends. */
  held: 'band.heldPrompt',
}

type Options = { language?: string; notify?: boolean; pauseAtAdzan?: boolean; pauseMinutes?: number }

/** The core's ports, answered by Claude Code: network, store, clock. */
async function coreDeps($: EngineInterface): Promise<Deps> {
  const at = await $.clock.now()

  return {
    now: () => at,
    fetch: async url => {
      const res = await $.http.fetch(url, {
        timeoutMs: 15_000,
        headers: { accept: 'application/json' },
      })

      return { status: res.status, text: res.text }
    },
    storage: {
      get: key => $.store.get(`core.${key}`),
      set: (key, value) => $.store.set(`core.${key}`, value),
    },
  }
}

// The core's Snapshot and the contract's are the same shape; this line fails
// to compile if they drift apart.
const toState = (s: CoreSnapshot): Snapshot => s

// The module's own settings, from userConfig. A change in /config reloads the module.
let lang = 'en'
let tr = translator(lang)
let shouldNotify = false
let pauseMs = 0
let lastAttempt = 0

/** Changes the alert prefs (done, snooze, skip) and keeps them across sessions. */
async function savePrefs($: EngineInterface, change: (p: AlertPrefs) => AlertPrefs) {
  const prefs = await update($, alerts, change)
  await $.store.set(STORE.alerts, prefs)
}

/** The adzan pause right now, or null (also when the option is off). */
async function currentPause($: EngineInterface): Promise<PauseView | null> {
  if (pauseMs <= 0) return null
  const { snapshot } = await read($, data)
  if (!snapshot) return null

  return buildPause(snapshot, await $.clock.now(), lang, await read($, alerts), pauseMs)
}

/** Held prompts are kept at most this long, then dropped unread. */
const HELD_MAX_AGE_MS = 3 * 60 * 60_000
/** At most this many characters are kept, all held prompts together. */
const HELD_MAX_CHARS = 20_000

type Held = { text: string; at: number }

function asHeld(value: unknown): Held | null {
  if (typeof value !== 'object' || value === null) return null
  const h = value as Partial<Held>

  return typeof h.text === 'string' && h.text !== '' && typeof h.at === 'number' ? { text: h.text, at: h.at } : null
}

/** Keeps a prompt sent during the pause, after any held before it. */
async function hold($: EngineInterface, text: string) {
  const at = await $.clock.now()
  const earlier = asHeld(await $.store.get(STORE.held))
  const joined = earlier && at - earlier.at < HELD_MAX_AGE_MS ? `${earlier.text}\n\n${text}` : text
  await $.store.set(STORE.held, { text: joined.slice(0, HELD_MAX_CHARS), at })
}

/** Once the pause is over, offers the held prompt back as a suggestion (Tab takes it). */
async function restoreHeld($: EngineInterface) {
  const held = asHeld(await $.store.get(STORE.held))
  if (!held) return
  if (await currentPause($)) return
  await $.store.set(STORE.held, null)
  if ((await $.clock.now()) - held.at > HELD_MAX_AGE_MS) return
  await $.prompt.suggest({ text: held.text }).catch(() => undefined)
  $.ui.toast(tr.t('pause.restored'))
}

/** The user's own prompt: typed at the prompt, sent from the phone/web bridge, or submitted as theirs. */
function isFromUser(origin: unknown): boolean {
  if (typeof origin !== 'object' || origin === null) return false
  const o = origin as { kind?: string; asUser?: boolean }

  return o.kind === 'composer' || o.kind === 'bridge' || o.asUser === true
}

async function refresh($: EngineInterface, force = false) {
  lastAttempt = await $.clock.now()
  try {
    const snapshot = toState(await getSnapshot(await coreDeps($), { force }))
    await update($, data, () => ({ snapshot, error: null }))
  } catch (error) {
    await update($, data, d => ({ ...d, error: (error as Error).message }))
  }
}

/** A toast (and, if enabled, a notification) once per heads-up and once per due prayer. */
async function announce($: EngineInterface, at: number) {
  const { snapshot } = await read($, data)
  if (!snapshot) return
  const prefs = await read($, alerts)
  const state = alertState(snapshot.schedule, at, prefs)
  if (state.kind === 'normal') return
  const prayer = state.kind === 'due' ? state.prayer : state.next.prayer
  const key = `${state.kind}:${prayer.name}:${prayer.at}`
  if ((await $.store.get(STORE.lastAlert)) === key) return
  await $.store.set(STORE.lastAlert, key)

  const view = buildView(snapshot, at, lang, prefs)
  if (!view.alert) return
  $.ui.toast(view.alert, { timeoutMs: 8000 })
  if (shouldNotify) {
    const title = tr.t(state.kind === 'due' ? 'notify.dueTitle' : 'notify.headsUpTitle', {
      prayer: tr.prayer(prayer.name),
    })
    await $.ui.notify(view.alert, { title }).catch(() => undefined)
  }
}

/** Every 30 s: move the clock, refetch on a new day or after a failure, raise alerts. */
async function tick($: EngineInterface) {
  const at = await $.clock.now()
  await update($, now, () => at)
  const { snapshot } = await read($, data)
  const isNewDay =
    snapshot !== null &&
    localDate(at, snapshot.schedule.utcOffsetMinutes) !== snapshot.schedule.date
  const shouldRetry = (snapshot === null || snapshot.isStale) && at - lastAttempt > RETRY_MS
  if (isNewDay || shouldRetry) await refresh($)
  await announce($, at)
  await restoreHeld($)
}

export const register: Register = (on, options: Options) => {
  lang = options.language ?? 'en'
  tr = translator(lang)
  shouldNotify = options.notify === true
  pauseMs = options.pauseAtAdzan === true ? Math.min(60, Math.max(1, options.pauseMinutes ?? 15)) * 60_000 : 0

  // The adzan pause: hold the person's new prompts. Work already running, slash
  // commands, and prompts from anywhere else (notifications, peers, schedules) go on.
  on('prompt.submit', async ($, e, next) => {
    if (pauseMs <= 0 || e.command || !isFromUser(e.origin)) return next(e)
    const pause = await currentPause($)
    if (!pause) return next(e)
    await hold($, e.text)

    return { drop: pause.blocked }
  })

  on('command.run', { command: 'shalat' }, async ($, e) => {
    const { snapshot } = await read($, data)
    if (e.args.trim() === 'skip') {
      const at = await $.clock.now()
      const state = snapshot ? pauseState(snapshot.schedule, at, await read($, alerts), pauseMs) : null
      if (!snapshot || !state?.isPaused) return { text: tr.t('pause.notPaused') }
      await savePrefs($, p => skipPause(p, snapshot.schedule, state.prayer))
      await restoreHeld($)

      return { text: tr.t('pause.skipped', { prayer: tr.prayer(state.prayer.name) }) }
    }
    if (!snapshot) return { text: tr.t('band.loading') }
    const view = buildView(snapshot, await $.clock.now(), lang, await read($, alerts))

    return { text: [view.alert ?? view.headline, view.times.map(t => `${t.label} ${t.time}`).join('  ')].join('\n') }
  })

  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await $.command.register({ name: 'shalat', description: tr.t('pause.command') })
    const isCollapsed = (await $.store.get(STORE.collapsed)) === true
    const saved = (await $.store.get(STORE.alerts)) as AlertPrefs | undefined
    await update($, ui, u => ({ ...u, isCollapsed }))
    if (saved && Array.isArray(saved.dismissed)) await update($, alerts, () => saved)
    const startedAt = await $.clock.now()
    await update($, now, () => startedAt)

    // Fetch after the session is ready, so a slow network never holds the first prompt.
    $.clock.after(0, () => void tick($))
    $.clock.every(TICK_MS, () => void tick($))

    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const [{ snapshot, error }, at, state, prefs] = await Promise.all([
      read($, data),
      read($, now),
      read($, ui),
      read($, alerts),
    ])

    const setUi = (change: Partial<BandUi>) => update($, ui, u => ({ ...u, ...change }))
    const setCollapsed = async (isCollapsed: boolean) => {
      await setUi({ isCollapsed })
      await $.store.set(STORE.collapsed, isCollapsed)
    }
    const changeCity = async (input: string) => {
      const name = input.trim()
      if (!name) return
      await setUi({ isBusy: true, message: tr.t('city.looking', { city: name }) })
      try {
        const snap = toState(await setManualCity(await coreDeps($), name))
        await update($, data, () => ({ snapshot: snap, error: null }))
        await setUi({ isBusy: false, isEditing: false, message: null })
        $.ui.toast(tr.t('city.set', { city: snap.location.city }))
      } catch (err) {
        await setUi({ isBusy: false, message: (err as Error).message })
      }
    }
    const useMyLocation = async () => {
      await setUi({ isBusy: true, message: null })
      try {
        const snap = toState(await clearManualCity(await coreDeps($)))
        await update($, data, () => ({ snapshot: snap, error: null }))
        await setUi({ isBusy: false, isEditing: false })
        $.ui.toast(tr.t('city.cleared'))
      } catch (err) {
        await setUi({ isBusy: false, message: (err as Error).message })
      }
    }

    // The "Change city" field.
    if (state.isEditing) {
      const isManual = snapshot?.location.source === 'manual'

      return (
        <Box flexDirection="column">
          <Input
            key="city"
            label={tr.t('buttons.changeCity')}
            placeholder={tr.t('city.placeholder')}
            submitLabel={tr.t('buttons.set')}
            autoFocus
            onSubmit={value => void changeCity(value)}
          />
          <Box flexDirection="row" gap={1}>
            {state.message !== null && (
              <Text dimColor wrap="truncate-end">
                {cleanText(state.message, 160)}
              </Text>
            )}
            {isManual && !state.isBusy && (
              <Button key="auto" label={tr.t('buttons.useMyLocation')} onPress={() => useMyLocation()} />
            )}
            <Button
              key="cancel"
              label={tr.t('buttons.cancel')}
              role="dismiss"
              onPress={() => setUi({ isEditing: false, isBusy: false, message: null })}
            />
          </Box>
        </Box>
      )
    }

    // Nothing to show yet: loading, or the error and a way out.
    if (!snapshot || at === 0) {
      return (
        <Box flexDirection="row" gap={1}>
          <Text dimColor wrap="truncate-end">
            {error ? tr.t('band.unavailable', { reason: cleanText(error, 160) }) : tr.t('band.loading')}
          </Text>
          {error !== null && (
            <Button key="retry" label={tr.t('buttons.retry')} onPress={() => refresh($, true)} />
          )}
          {error !== null && (
            <Button key="city" label={tr.t('buttons.changeCity')} onPress={() => setUi({ isEditing: true })} />
          )}
        </Box>
      )
    }

    const view = buildView(snapshot, at, lang, prefs)
    const place = [view.city, ...view.notes].join(' · ')

    // It's time: green, with "Done praying" and "Remind in 10 min".
    if (view.kind === 'due') {
      const current = alertState(snapshot.schedule, at, prefs)
      const due = current.kind === 'due' ? current.prayer : null

      const pause = buildPause(snapshot, at, lang, prefs, pauseMs)

      return (
        <Box flexDirection="column">
        <Box flexDirection="row" gap={1} flexWrap="wrap">
          <Text color="success" bold>
            {view.alert}
          </Text>
          <Button
            key="done"
            label={tr.t('buttons.done')}
            variant="primary"
            onPress={async () => {
              if (due) await savePrefs($, p => dismiss(p, snapshot.schedule, due))
              await restoreHeld($)
            }}
          />
          <Button key="remind" label={tr.t('buttons.remind')} onPress={async () => {
            const pressedAt = await $.clock.now()
            await savePrefs($, p => snooze(p, pressedAt))
            await restoreHeld($)
          }} />
        </Box>
        {pause !== null && (
          <Text dimColor italic>
            {pause.banner}
          </Text>
        )}
        </Box>
      )
    }

    const line = view.kind === 'heads-up' ? view.alert : undefined

    // Collapsed: one line.
    if (state.isCollapsed) {
      return (
        <Box flexDirection="row" gap={1}>
          <Text color={line ? 'warning' : undefined} dimColor={!line} wrap="truncate-end">
            {line ?? view.collapsed}
          </Text>
          <Button key="expand" label={tr.t('buttons.expand')} plain dimColor onPress={() => setCollapsed(false)} />
        </Box>
      )
    }

    // Normal: the next prayer, today's five, and the buttons.
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="space-between" gap={2}>
          <Text bold wrap="truncate-end">
            {view.headline}
          </Text>
          <Text dimColor wrap="truncate-end">
            {place}
          </Text>
        </Box>
        <Box flexDirection="row" columnGap={2} flexWrap="wrap">
          {view.times.map(t =>
            t.isNext ? (
              <Text color="claude" bold>
                {t.label} {t.time}
              </Text>
            ) : (
              <Text dimColor>
                {t.label} {t.time}
              </Text>
            ),
          )}
        </Box>
        {line !== undefined && (
          <Text color="warning" italic>
            {line}
          </Text>
        )}
        <Box flexDirection="row" gap={1}>
          <Button key="collapse" label={tr.t('buttons.collapse')} onPress={() => setCollapsed(true)} />
          <Button
            key="change-city"
            label={tr.t('buttons.changeCity')}
            onPress={() => setUi({ isEditing: true, message: null })}
          />
        </Box>
      </Box>
    )
  })
}
