#!/usr/bin/env node
/**
 * shalat: the core from a terminal.
 *
 *   shalat next [--json] [--lang id]     the next prayer
 *   shalat today [--json] [--lang id]    today's five times
 *   shalat city <name>                   set the city by hand ("Bandung", "Istanbul, Turkey")
 *   shalat city --clear                  go back to detecting it by IP
 *   shalat refresh                       fetch again now
 */

import { buildView } from '../view.ts'
import { clearManualCity, getSnapshot, setManualCity } from '../service.ts'
import { translator } from '../i18n/index.ts'
import type { Deps, Snapshot } from '../types.ts'
import { fileStorage, nodeFetcher } from './fs-storage.ts'

const HELP = `shalat: five daily prayer times in your terminal

Usage:
  shalat next [--json] [--lang en|id]   the next prayer
  shalat today [--json] [--lang en|id]  today's five times
  shalat city <name>                    set the city ("Bandung", "Istanbul, Turkey")
  shalat city --clear                   detect the city by IP again
  shalat refresh                        fetch again now

Environment: SHALAT_LANG (default en), SHALAT_CACHE_DIR.`

export type Io = { out: (line: string) => void; err: (line: string) => void }

export async function main(argv: string[], deps: Deps, io: Io, env = process.env): Promise<number> {
  const positional: string[] = []
  const flags = new Set<string>()
  let langArg: string | undefined
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string
    if (a === '--lang') langArg = argv[++i]
    else if (a.startsWith('--lang=')) langArg = a.slice(7)
    else if (a.startsWith('--')) flags.add(a.slice(2))
    else positional.push(a)
  }
  const flag = (name: string) => flags.has(name)
  const lang = langArg ?? env.SHALAT_LANG ?? 'en'
  const [command = 'next', ...rest] = positional
  const isJson = flag('json')
  const tr = translator(lang)

  try {
    let snapshot: Snapshot
    if (command === 'help' || flag('help')) {
      io.out(HELP)

      return 0
    } else if (command === 'city') {
      if (flag('clear')) {
        snapshot = await clearManualCity(deps)
        io.err(tr.t('city.cleared'))
      } else {
        const name = rest.join(' ')
        if (!name) {
          io.err('Usage: shalat city <name> | --clear')

          return 2
        }
        snapshot = await setManualCity(deps, name)
        io.err(tr.t('city.set', { city: snapshot.location.city }))
      }
    } else if (command === 'refresh') {
      snapshot = await getSnapshot(deps, { force: true })
    } else if (command === 'next' || command === 'today') {
      snapshot = await getSnapshot(deps)
    } else {
      io.err(`Unknown command: ${command}\n\n${HELP}`)

      return 2
    }

    const view = buildView(snapshot, deps.now(), lang)
    if (isJson) {
      io.out(
        JSON.stringify(
          {
            next: { ...view.next, at: new Date(view.next.at).toISOString() },
            state: view.kind,
            alert: view.alert ?? null,
            times: view.times,
            city: view.city,
            country: snapshot.location.country,
            source: snapshot.location.source,
            provider: snapshot.schedule.provider,
            date: snapshot.schedule.date,
            isStale: snapshot.isStale,
          },
          null,
          2,
        ),
      )
    } else if (command === 'today') {
      const notes = view.notes.length ? ` (${view.notes.join(', ')})` : ''
      io.out(`${view.city}${notes} · ${snapshot.schedule.date}`)
      for (const t of view.times) {
        io.out(`${t.isNext ? '›' : ' '} ${t.label.padEnd(8)} ${t.time}`)
      }
    } else {
      io.out(view.alert ?? view.headline)
    }

    return 0
  } catch (error) {
    io.err(tr.t('band.unavailable', { reason: (error as Error).message }))

    return 1
  }
}

const isEntry = import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('cli.js')
if (isEntry) {
  const deps: Deps = { fetch: nodeFetcher(), storage: fileStorage(), now: () => Date.now() }
  main(process.argv.slice(2), deps, {
    out: line => console.log(line),
    err: line => console.error(line),
  }).then(code => {
    process.exitCode = code
  })
}
