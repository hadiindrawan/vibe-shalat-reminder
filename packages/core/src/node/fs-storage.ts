/**
 * Node-only: the core's Storage as one JSON file, and a Fetcher over the
 * global fetch with a timeout.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

import type { Fetcher, Storage } from '../types.ts'

/** `$SHALAT_CACHE_DIR`, else `$XDG_CACHE_HOME/vibe-shalat-reminder`, else `~/.cache/vibe-shalat-reminder`. */
export function defaultCacheFile(env: NodeJS.ProcessEnv = process.env): string {
  const dir =
    env.SHALAT_CACHE_DIR ??
    join(env.XDG_CACHE_HOME ?? join(homedir(), '.cache'), 'vibe-shalat-reminder')

  return join(dir, 'cache.json')
}

export function fileStorage(file: string = defaultCacheFile()): Storage {
  const load = (): Record<string, unknown> => {
    try {
      const data: unknown = JSON.parse(readFileSync(file, 'utf8'))

      return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}
    } catch {
      return {}
    }
  }

  return {
    get: async key => load()[key],
    set: async (key, value) => {
      const data = load()
      data[key] = value
      // The cache holds your approximate location: readable by you alone.
      mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
      const tmp = `${file}.${process.pid}.tmp`
      writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 })
      renameSync(tmp, file)
    },
  }
}

export function nodeFetcher(timeoutMs = 15_000): Fetcher {
  return async url => {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: 'application/json', 'user-agent': 'vibe-shalat-reminder' },
    })

    return { status: res.status, text: await res.text() }
  }
}
