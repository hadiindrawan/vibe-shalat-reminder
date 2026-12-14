/**
 * The Claude Code adapter: a band above the prompt. It only reads from the
 * core (packages/core) and draws; prayer times, location, cache, alerts and
 * labels all live there.
 */

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import {
  alertState,
  buildView,
  clearManualCity,
  dismiss,
  getSnapshot,
  localDate,
  NO_ALERTS,
  setManualCity,
  snooze,
  translator,
  type Deps,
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
const STORE = { collapsed: 'band.isCollapsed', alerts: 'band.alerts', lastAlert: 'band.lastAlert' }

type Options = { language?: string; notify?: boolean }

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
let lastAttempt = 0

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
}

export const register: Register = (on, options: Options) => {
  lang = options.language ?? 'en'
  tr = translator(lang)
  shouldNotify = options.notify === true

  on('session.start', async ($, e, next) => {
    const result = await next(e)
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
    const setPrefs = async (change: (p: AlertPrefs) => AlertPrefs) => {
      const nextPrefs = await update($, alerts, change)
      await $.store.set(STORE.alerts, nextPrefs)
    }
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
                {state.message}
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
            {error ? tr.t('band.unavailable', { reason: error }) : tr.t('band.loading')}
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

      return (
        <Box flexDirection="row" gap={1} flexWrap="wrap">
          <Text color="success" bold>
            {view.alert}
          </Text>
          <Button
            key="done"
            label={tr.t('buttons.done')}
            variant="primary"
            onPress={() => (due ? setPrefs(p => dismiss(p, snapshot.schedule, due)) : undefined)}
          />
          <Button key="remind" label={tr.t('buttons.remind')} onPress={async () => {
            const pressedAt = await $.clock.now()
            await setPrefs(p => snooze(p, pressedAt))
          }} />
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
